import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

const server = 'http://localhost:8080'

export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/api': server, '/photos': server } },
  test: {
    environment: 'jsdom',
    // The browser tests in e2e/ run with Playwright.
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: './src/test-setup.ts',
  },
})
