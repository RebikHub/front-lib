import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'jsdom',
    include: ['packages/crs-arch/src/**/*.test.ts'],
    globals: false,
  },
})