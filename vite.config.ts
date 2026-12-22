/// <reference types="vitest/config" />
import { appendFileSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { addCsp } from './scripts/csp.mjs'

/** Only for the built site: the dev server needs inline scripts and a socket of its own. */
const csp: Plugin = {
  name: 'knightlight-csp',
  apply: 'build',
  transformIndexHtml: { order: 'post', handler: addCsp },
}

/** Credits Vite can't see: @dnd-kit comes already bundled inside react-chessboard, and JetBrains Mono is a plain file. */
const extraLicenses: Plugin = {
  name: 'knightlight-extra-licenses',
  apply: 'build',
  writeBundle(options) {
    const mit = readFileSync('node_modules/@dnd-kit/core/LICENSE', 'utf8').trim()
    const ofl = readFileSync('public/fonts/OFL-JetBrainsMono.txt', 'utf8').trim()
    appendFileSync(
      join(options.dir!, 'licenses.txt'),
      `\n\n## @dnd-kit (core, modifiers, utilities, accessibility), inside react-chessboard (MIT)\n\n${mit}\n\n## JetBrains Mono (OFL-1.1)\n\n${ofl}\n`,
    )
  },
}

// https://vite.dev/config/
export default defineConfig({
  // Relative, so the site also works under a path like /knightlight/ on GitHub Pages.
  base: './',
  build: { license: { fileName: 'licenses.txt' } },
  plugins: [react(), csp, extraLicenses],
  test: {
    environment: 'jsdom',
    setupFiles: 'src/test/setup.ts',
    globals: true,
  },
})
