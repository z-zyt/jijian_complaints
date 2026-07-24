require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const path = require('path');
const authRoutes = require('./routes/auth');
const complaintRoutes = require('./routes/complaints');
const uploadRoutes = require('./routes/upload');
const { initAdmin } = require('./models/Admin');

const app = express();

// 中间件
app.use(cors());
app.use(express.json({ limit: '10mb' }));
// JSON 解析错误兜底，避免非法请求体导致进程崩溃
app.use((err, req, res, next) => {
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ message: '请求格式错误' });
  }
  next(err);
});
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// 路由
app.use('/api/auth', authRoutes);
app.use('/api/complaints', complaintRoutes);
app.use('/api/upload', uploadRoutes);

// 健康检查
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

// 连接数据库并启动服务
const PORT = process.env.PORT || 3000;

mongoose.connect(process.env.MONGODB_URI)
  .then(async () => {
    console.log('MongoDB 连接成功');
    // 清理历史残留的唯一索引（queryCode 字段已废弃）
    try {
      await mongoose.model('Complaint').collection.dropIndex('queryCode_1');
      console.log('已删除残留索引 queryCode_1');
    } catch (e) {
      // 索引不存在时忽略
    }
    await initAdmin();
    app.listen(PORT, () => {
      console.log(`服务器运行在 http://localhost:${PORT}`);
      console.log(`管理后台 API: http://localhost:${PORT}/api/auth/login`);
    });
  })
  .catch(err => {
    console.error('MongoDB 连接失败:', err.message);
    process.exit(1);
  });
