/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // Relative, so the site also works under a path like /chess-review-app/ on GitHub Pages.
  base: './',
  build: { license: { fileName: 'licenses.txt' } },
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: 'src/test/setup.ts',
    globals: true,
  },
})
