import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/upload': 'http://localhost:8001',
      '/documents': 'http://localhost:8001',
      '/chat': 'http://localhost:8001',
      '/system': 'http://localhost:8001',
      '/health': 'http://localhost:8001',
    },
  },
})
