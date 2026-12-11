import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Served from https://<user>.github.io/wellbeing-dashboard/
export default defineConfig({
  base: '/wellbeing-dashboard/',
  plugins: [react()],
  build: { chunkSizeWarningLimit: 1200 },
})
