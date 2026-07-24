import axios from 'axios'

const api = axios.create({
  baseURL: '/api',
  timeout: 30000
})

// 提交举报
export function submitComplaint(data) {
  return api.post('/complaints/submit', data)
}

// 查询举报进度
export function queryComplaint(data) {
  return api.post('/complaints/query', data)
}

// 上传文件（支持进度回调 onProgress(percent)）
export function uploadFile(file, onProgress) {
  const formData = new FormData()
  formData.append('file', file)
  return api.post('/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress(e) {
      if (onProgress && e.total) {
        onProgress(Math.round((e.loaded / e.total) * 100))
      }
    }
  })
}

export default api
