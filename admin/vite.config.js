import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  // 生产构建后通过 Nginx 的 /admin/ 子路径访问，资源引用统一加 base
  base: '/admin/',
  plugins: [vue()],
  server: {
    port: 7003,
    proxy: {
      '/api': 'http://localhost:7001',
      '/uploads': 'http://localhost:7001'
    }
  }
})
