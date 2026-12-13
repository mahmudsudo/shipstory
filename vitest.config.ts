import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    // Initial jsdom/React rendering can be slower on resource-constrained WSL hosts.
    testTimeout: 15000,
    css: true,
  },
})
