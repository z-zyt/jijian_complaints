const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const adminSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  name: { type: String, default: '管理员' },
  role: { type: String, enum: ['admin', 'staff'], default: 'admin' },
  // 账号启用状态：true 启用，false 禁用（禁用的账号无法登录）
  enabled: { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now }
});

adminSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 10);
  next();
});

adminSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

const Admin = mongoose.model('Admin', adminSchema);

async function initAdmin() {
  const count = await Admin.countDocuments();
  if (count === 0) {
    await Admin.create({
      username: process.env.ADMIN_DEFAULT_USERNAME || 'admin',
      password: process.env.ADMIN_DEFAULT_PASSWORD || 'admin123',
      name: '系统管理员',
      role: 'admin'
    });
    console.log('默认管理员账号已创建: admin / admin123');
  }
}

module.exports = { Admin, initAdmin };
