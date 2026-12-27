import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

const server = 'http://localhost:8080'

export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/api': server, '/photos': server } },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test-setup.ts',
  },
})
