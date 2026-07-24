const express = require('express');
const jwt = require('jsonwebtoken');
const { Admin } = require('../models/Admin');
const auth = require('../middleware/auth');

const router = express.Router();

// 登录
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ message: '请输入用户名和密码' });
    }

    const admin = await Admin.findOne({ username });
    if (!admin) {
      return res.status(401).json({ message: '用户名或密码错误' });
    }

    if (admin.enabled === false) {
      return res.status(403).json({ message: '该账号已被禁用，请联系管理员' });
    }

    const isMatch = await admin.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: '用户名或密码错误' });
    }

    const token = jwt.sign(
      { id: admin._id, username: admin.username, name: admin.name, role: admin.role },
      process.env.JWT_SECRET,
      { expiresIn: '30m' }
    );

    res.json({
      token,
      user: { id: admin._id, username: admin.username, name: admin.name, role: admin.role }
    });
  } catch (err) {
    res.status(500).json({ message: '服务器错误', error: err.message });
  }
});

// 获取当前用户信息
router.get('/me', auth, async (req, res) => {
  try {
    const admin = await Admin.findById(req.user.id).select('-password');
    if (!admin) {
      return res.status(404).json({ message: '用户不存在' });
    }
    res.json(admin);
  } catch (err) {
    res.status(500).json({ message: '服务器错误', error: err.message });
  }
});

// 修改密码
router.put('/password', auth, async (req, res) => {
  try {
    const { oldPassword, newPassword } = req.body;
    const admin = await Admin.findById(req.user.id);

    if (!admin) {
      return res.status(404).json({ message: '用户不存在' });
    }

    const isMatch = await admin.comparePassword(oldPassword);
    if (!isMatch) {
      return res.status(400).json({ message: '原密码错误' });
    }

    admin.password = newPassword;
    await admin.save();

    res.json({ message: '密码修改成功' });
  } catch (err) {
    res.status(500).json({ message: '服务器错误', error: err.message });
  }
});

// 获取所有管理员（分页，仅admin可操作）
router.get('/admins', auth, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: '无权限' });
    }
    const { keyword = '', page = 1, limit = 20 } = req.query;
    const filter = {};
    if (keyword) {
      filter.$or = [
        { username: { $regex: keyword, $options: 'i' } },
        { name: { $regex: keyword, $options: 'i' } }
      ];
    }
    const total = await Admin.countDocuments(filter);
    const admins = await Admin.find(filter)
      .select('-password')
      .sort('-createdAt')
      .skip((Number(page) - 1) * Number(limit))
      .limit(Number(limit));
    res.json({
      list: admins,
      total,
      page: Number(page),
      limit: Number(limit)
    });
  } catch (err) {
    res.status(500).json({ message: '服务器错误', error: err.message });
  }
});

// 启用 / 禁用账号（仅admin可操作）
router.put('/admins/:id/enabled', auth, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: '无权限' });
    }
    const { enabled } = req.body;
    if (typeof enabled !== 'boolean') {
      return res.status(400).json({ message: 'enabled 必须为布尔值' });
    }
    // 防止管理员禁用自己
    if (req.params.id === req.user.id && enabled === false) {
      return res.status(400).json({ message: '不能禁用当前登录的账号' });
    }
    const admin = await Admin.findById(req.params.id);
    if (!admin) {
      return res.status(404).json({ message: '账号不存在' });
    }
    admin.enabled = enabled;
    await admin.save();
    res.json({ message: enabled ? '账号已启用' : '账号已禁用' });
  } catch (err) {
    res.status(500).json({ message: '服务器错误', error: err.message });
  }
});

// 创建管理员（仅admin可操作）
router.post('/admins', auth, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: '无权限' });
    }

    const { username, password, name, role, enabled } = req.body;
    const existing = await Admin.findOne({ username });
    if (existing) {
      return res.status(400).json({ message: '用户名已存在' });
    }

    const admin = await Admin.create({
      username,
      password,
      name,
      role: role || 'staff',
      enabled: enabled === undefined ? true : !!enabled
    });
    res.status(201).json({ message: '账号创建成功', admin: { id: admin._id, username, name, role } });
  } catch (err) {
    res.status(500).json({ message: '服务器错误', error: err.message });
  }
});

// 修改账号密码
// 本人修改：需提供 oldPassword
// 管理员修改任意账号：PUT /auth/password/:id，仅需 newPassword
router.put('/password/:id', auth, async (req, res) => {
  try {
    const { id } = req.params;
    const { newPassword } = req.body;

    if (!newPassword || newPassword.length < 6) {
      return res.status(400).json({ message: '新密码至少6位' });
    }

    // 管理员可修改任意账号；非管理员只能修改自己
    if (req.user.role !== 'admin' && id !== req.user.id) {
      return res.status(403).json({ message: '无权限修改该账号' });
    }

    const admin = await Admin.findById(id);
    if (!admin) {
      return res.status(404).json({ message: '账号不存在' });
    }

    admin.password = newPassword;
    await admin.save();

    res.json({ message: '密码修改成功' });
  } catch (err) {
    res.status(500).json({ message: '服务器错误', error: err.message });
  }
});

// 删除管理员（仅admin可操作）
router.delete('/admins/:id', auth, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: '无权限' });
    }

    if (req.params.id === req.user.id) {
      return res.status(400).json({ message: '不能删除自己的账号' });
    }

    await Admin.findByIdAndDelete(req.params.id);
    res.json({ message: '账号已删除' });
  } catch (err) {
    res.status(500).json({ message: '服务器错误', error: err.message });
  }
});

module.exports = router;
