// vite.config.ts
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],

  server: {
    host: true, 
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://192.168.1.17:5000', 
        changeOrigin: true,
      },
      '/auth': {
        target: 'http://192.168.1.17:5000', 
        changeOrigin: true,
      }
    }
  },

  build: {
    
    sourcemap: false,
    
    
    minify: 'terser',
    
   
    terserOptions: {
      compress: {
        drop_console: true,  
        drop_debugger: true, 
      },
    },
    
    
    chunkSizeWarningLimit: 1600,
  }
})