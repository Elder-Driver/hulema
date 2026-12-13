import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  test: {
    environment: 'node',
    clearMocks: true,
    pool: 'threads',
    maxWorkers: 1,
    isolate: false,
  },
})
