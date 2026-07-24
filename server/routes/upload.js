const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const router = express.Router();

// 确保上传目录存在
const uploadDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${Date.now()}-${Math.round(Math.random() * 1E9)}${ext}`);
  }
});

// 支持：图片、视频、压缩包（zip/rar/7z）、常见文档
const allowedMimes = [
  'image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/bmp',
  'video/mp4', 'video/quicktime', 'video/x-msvideo', 'video/x-matroska', 'video/webm',
  'application/zip', 'application/x-rar-compressed', 'application/x-7z-compressed',
  'application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
];
// 通过扩展名兜底（部分压缩包 mimetype 为空或不标准）
const allowedExts = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp', '.mp4', '.mov', '.avi', '.mkv', '.webm', '.zip', '.rar', '.7z', '.pdf', '.doc', '.docx'];

const fileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();
  if (allowedMimes.includes(file.mimetype) || allowedExts.includes(ext)) {
    cb(null, true);
  } else {
    cb(new Error('不支持的文件类型，仅支持图片、视频、压缩包（zip/rar/7z）及文档'), false);
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 100 * 1024 * 1024 } // 100MB
});

// 单文件上传
router.post('/', upload.single('file'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ message: '请选择文件' });
  }
  res.json({
    message: '上传成功',
    file: { filename: req.file.filename, originalname: req.file.originalname, size: req.file.size, url: `/uploads/${req.file.filename}` }
  });
});

// 多文件上传
router.post('/multi', upload.array('files', 9), (req, res) => {
  if (!req.files || req.files.length === 0) {
    return res.status(400).json({ message: '请选择文件' });
  }
  const files = req.files.map(f => ({
    filename: f.filename, originalname: f.originalname, size: f.size, url: `/uploads/${f.filename}`
  }));
  res.json({ message: '上传成功', files });
});

module.exports = router;
