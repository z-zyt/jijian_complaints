const express = require('express');
const crypto = require('crypto');
const Complaint = require('../models/Complaint');
const auth = require('../middleware/auth');

const router = express.Router();

const statusLabels = {
  pending: '待处理',
  processing: '处理中',
  resolved: '已处理'
};

const ALLOWED_STATUS = ['pending', 'processing', 'resolved'];

// ============ 前端公开接口 ============

// 提交举报
router.post('/submit', async (req, res) => {
  try {
    const { target, name, phone, captcha, content, attachments } = req.body;

    if (!target || !name || !phone || !captcha || !content) {
      return res.status(400).json({ message: '请填写所有必填项' });
    }

    // 手机号格式校验
    if (!/^1[3-9]\d{9}$/.test(phone.trim())) {
      return res.status(400).json({ message: '联系方式必须是有效的手机号' });
    }

    const complaint = await Complaint.create({
      target: target.trim(),
      name: name.trim(),
      phone: phone.trim(),
      captcha,
      content: content.trim(),
      attachments: attachments || []
    });

    res.status(201).json({
      message: '举报提交成功'
    });
  } catch (err) {
    res.status(500).json({ message: '提交失败', error: err.message });
  }
});

// 查询举报进度
router.post('/query', async (req, res) => {
  try {
    const { queryCode, queryPassword } = req.body;
    if (!queryCode || !queryPassword) {
      return res.status(400).json({ message: '请输入查询编号和查询密码' });
    }

    const complaint = await Complaint.findOne({ queryCode, queryPassword });
    if (!complaint) {
      return res.status(404).json({ message: '查询编号或密码错误' });
    }

    res.json({
      queryCode: complaint.queryCode,
      target: complaint.target,
      content: complaint.content,
      status: complaint.status,
      statusLabel: statusLabels[complaint.status],
      handlerNotes: complaint.handlerNotes || '',
      createdAt: complaint.createdAt,
      handledAt: complaint.handledAt
    });
  } catch (err) {
    res.status(500).json({ message: '查询失败', error: err.message });
  }
});

// ============ 管理后台接口 ============

// 获取所有举报列表（管理端）
router.get('/admin/list', auth, async (req, res) => {
  try {
    const { status, keyword, page = 1, limit = 20, sort = '-createdAt' } = req.query;
    const filter = { isDelete: 0 };

    if (status) filter.status = status;
    if (keyword) {
      filter.$or = [
        { target: { $regex: keyword, $options: 'i' } },
        { content: { $regex: keyword, $options: 'i' } },
        { queryCode: { $regex: keyword, $options: 'i' } },
        { name: { $regex: keyword, $options: 'i' } },
        { phone: { $regex: keyword, $options: 'i' } }
      ];
    }

    const total = await Complaint.countDocuments(filter);
    const complaints = await Complaint.find(filter)
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(Number(limit))
      .lean();

    const list = complaints.map(c => ({
      ...c,
      statusLabel: statusLabels[c.status]
    }));

    res.json({ list, total, page: Number(page), limit: Number(limit) });
  } catch (err) {
    res.status(500).json({ message: '查询失败', error: err.message });
  }
});

// 获取举报详情（管理端）
router.get('/admin/detail/:id', auth, async (req, res) => {
  try {
    const complaint = await Complaint.findOne({ _id: req.params.id, isDelete: 0 });
    if (!complaint) {
      return res.status(404).json({ message: '举报不存在' });
    }
    res.json({
      ...complaint.toObject(),
      statusLabel: statusLabels[complaint.status]
    });
  } catch (err) {
    res.status(500).json({ message: '查询失败', error: err.message });
  }
});

// 更新举报状态/处理
router.put('/admin/handle/:id', auth, async (req, res) => {
  try {
    const { status, handlerNotes, evidence } = req.body;
    const complaint = await Complaint.findOne({ _id: req.params.id, isDelete: 0 });
    if (!complaint) {
      return res.status(404).json({ message: '举报不存在' });
    }

    if (status && !ALLOWED_STATUS.includes(status)) {
      return res.status(400).json({ message: '非法的状态值' });
    }

    // 标记为已处理时，佐证材料非必传
    if (status === 'resolved') {
      const ev = Array.isArray(evidence) ? evidence : [];
      complaint.evidence = ev;
    }

    complaint.status = status || complaint.status;
    complaint.handlerNotes = handlerNotes || complaint.handlerNotes;
    complaint.handlerName = req.user.name;
    if (status === 'resolved') {
      complaint.handledAt = new Date();
    }

    await complaint.save();
    res.json({ message: '处理成功', complaint: { ...complaint.toObject(), statusLabel: statusLabels[complaint.status] } });
  } catch (err) {
    res.status(500).json({ message: '处理失败', error: err.message });
  }
});

// 删除举报（逻辑删除：标记 isDelete=1，不真实删除数据）
router.delete('/admin/:id', auth, async (req, res) => {
  try {
    const complaint = await Complaint.findOne({ _id: req.params.id, isDelete: 0 });
    if (!complaint) {
      return res.status(404).json({ message: '举报不存在' });
    }
    complaint.isDelete = 1;
    complaint.updatedAt = new Date();
    await complaint.save();
    res.json({ message: '删除成功' });
  } catch (err) {
    res.status(500).json({ message: '删除失败', error: err.message });
  }
});

// 统计数据
router.get('/admin/stats', auth, async (req, res) => {
  try {
    const total = await Complaint.countDocuments({ isDelete: 0 });
    const pending = await Complaint.countDocuments({ isDelete: 0, status: 'pending' });
    const processing = await Complaint.countDocuments({ isDelete: 0, status: 'processing' });
    const resolved = await Complaint.countDocuments({ isDelete: 0, status: 'resolved' });

    res.json({ total, pending, processing, resolved });
  } catch (err) {
    res.status(500).json({ message: '查询失败', error: err.message });
  }
});

// 按时间范围统计每日投诉、举报总数（折线图）
// 支持两种模式：
//   1) range=7|14|30|90 （相对天数，默认 7）
//   2) start=YYYY-MM-DD & end=YYYY-MM-DD （自选日期，优先级更高）
router.get('/admin/trend', auth, async (req, res) => {
  try {
    const { range = '7', start: startStr, end: endStr } = req.query;

    let start, end;
    const isCustom = startStr && endStr;

    if (isCustom) {
      // 解析自选日期（本地零点，与 $dateToString 的 Asia/Shanghai 时区一致）
      const [sy, sm, sd] = String(startStr).split('-').map(Number);
      const [ey, em, ed] = String(endStr).split('-').map(Number);
      if (!sy || !sm || !sd || !ey || !em || !ed ||
          sm < 1 || sm > 12 || sd < 1 || sd > 31 || em < 1 || em > 12 || ed < 1 || ed > 31) {
        return res.status(400).json({ message: '日期格式错误，应为 YYYY-MM-DD' });
      }
      start = new Date(sy, sm - 1, sd, 0, 0, 0, 0);
      end = new Date(ey, em - 1, ed, 23, 59, 59, 999);
      // 校验日期真实存在（如 2026-02-30 会被自动归一化，需比对）
      if (start.getFullYear() !== sy || start.getMonth() !== sm - 1 || start.getDate() !== sd ||
          end.getFullYear() !== ey || end.getMonth() !== em - 1 || end.getDate() !== ed) {
        return res.status(400).json({ message: '日期不存在，请检查输入' });
      }
    } else {
      const days = Math.min(Math.max(parseInt(range, 10) || 7, 1), 366);
      end = new Date();
      end.setHours(23, 59, 59, 999);
      start = new Date(end);
      start.setDate(start.getDate() - (days - 1));
      start.setHours(0, 0, 0, 0);
    }

    const diffDays = Math.floor((end - start) / (24 * 60 * 60 * 1000)) + 1;
    const days = Math.min(Math.max(diffDays, 1), 366); // 限制最大 366 天

    const buckets = {};
    const labels = [];
    for (let i = 0; i < days; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      buckets[key] = 0;
      labels.push(key);
    }

    const data = await Complaint.aggregate([
      { $match: { createdAt: { $gte: start, $lte: end }, isDelete: 0 } },
      {
        $group: {
          _id: {
            $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'Asia/Shanghai' }
          },
          count: { $sum: 1 }
        }
      }
    ]);

    data.forEach(item => {
      if (buckets[item._id] !== undefined) buckets[item._id] = item.count;
    });

    res.json({
      range: days,
      custom: !!isCustom,
      start: labels[0],
      end: labels[labels.length - 1],
      labels,
      values: labels.map(l => buckets[l])
    });
  } catch (err) {
    res.status(500).json({ message: '查询失败', error: err.message });
  }
});

async function generateUniqueCode() {
  let code;
  let exists = true;
  while (exists) {
    code = Complaint.generateQueryCode();
    exists = await Complaint.findOne({ queryCode: code });
  }
  return code;
}

module.exports = router;
