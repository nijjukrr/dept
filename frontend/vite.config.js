import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import {buildSamples} from './buildSamples.js'

export default defineConfig({
  plugins: [react()],
  define: { __DEMO_PDFS__: JSON.stringify(buildSamples()) },
  build: {
    rollupOptions: {
      output: {
        assetFileNames: asset => asset.names?.includes('eng.traineddata.gz') ? 'ocr/[name][extname]' : 'assets/[name]-[hash][extname]',
      },
    },
  },
  server: {
    port: 5173,
    cors: true,
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
    },
  },
})
