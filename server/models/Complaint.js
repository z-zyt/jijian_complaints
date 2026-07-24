const mongoose = require('mongoose');

const complaintSchema = new mongoose.Schema({
  // 举报对象（参考图：投诉举报对象）
  target: { type: String, required: true },
  // 举报人姓名
  name: { type: String, required: true },
  // 联系方式
  phone: { type: String, required: true },
  // 图形验证码（仅验证用，提交后可不保存，但保留便于追溯）
  captcha: { type: String, default: '' },
  // 举报内容
  content: { type: String, required: true },
  // 附件（图片 / 视频 / 压缩包 等 URL）
  attachments: [{ type: String }],
  // 状态：待处理、处理中、已处理
  status: {
    type: String,
    enum: ['pending', 'processing', 'resolved'],
    default: 'pending'
  },
  // 佐证材料（已处理时上传）
  evidence: [{ type: String }],
  // 处理记录
  handlerName: { type: String, default: '' },
  handlerNotes: { type: String, default: '' },
  handledAt: { type: Date, default: null },
  // 逻辑删除标记：0 未删除（展示），1 已删除（不展示）
  isDelete: { type: Number, enum: [0, 1], default: 0 },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

// 生成唯一查询编号
complaintSchema.statics.generateQueryCode = function () {
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `JB${timestamp}${random}`;
};

complaintSchema.pre('save', function (next) {
  this.updatedAt = new Date();
  next();
});

module.exports = mongoose.model('Complaint', complaintSchema);
