import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'


export default defineConfig({
  // Relative paths: works at any GitHub Pages URL, repo name or custom domain
  base: './',
  plugins: [react()],
  build: { chunkSizeWarningLimit: 1200 },
})
