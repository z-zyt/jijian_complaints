import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  server: {
    port: 7002,
    proxy: {
      '/api': 'http://localhost:7001',
      '/uploads': 'http://localhost:7001'
    }
  }
})
