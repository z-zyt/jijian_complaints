import axios from 'axios'

const api = axios.create({
  baseURL: '/api',
  timeout: 30000
})

// 请求拦截器 - 添加 token
api.interceptors.request.use(config => {
  const token = localStorage.getItem('admin_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// 响应拦截器 - 处理 401
api.interceptors.response.use(
  response => response,
  error => {
    if (error.response?.status === 401) {
      localStorage.removeItem('admin_token')
      localStorage.removeItem('admin_user')
      window.location.href = '/admin/login'
    }
    return Promise.reject(error)
  }
)

// 认证
export const login = (data) => api.post('/auth/login', data)
export const getMe = () => api.get('/auth/me')
export const changePassword = (data) => api.put('/auth/password', data)
export const changePasswordById = (id, newPassword) => api.put(`/auth/password/${id}`, { newPassword })
export const getAdmins = (params) => api.get('/auth/admins', { params })
export const createAdmin = (data) => api.post('/auth/admins', data)
export const deleteAdmin = (id) => api.delete(`/auth/admins/${id}`)

// 举报管理
export const getComplaints = (params) => api.get('/complaints/admin/list', { params })
export const getComplaintDetail = (id) => api.get(`/complaints/admin/detail/${id}`)
export const handleComplaint = (id, data) => api.put(`/complaints/admin/handle/${id}`, data)
export const deleteComplaint = (id) => api.delete(`/complaints/admin/${id}`)
export const getStats = () => api.get('/complaints/admin/stats')
export const getTrend = (params) => api.get('/complaints/admin/trend', { params })
export const uploadFile = (file) => {
  const fd = new FormData()
  fd.append('file', file)
  return api.post('/upload', fd, { headers: { 'Content-Type': 'multipart/form-data' } })
}

export default api
