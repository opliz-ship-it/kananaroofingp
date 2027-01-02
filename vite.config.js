import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { buildStaticPages } from './src/utils/staticHead'

// Writes one HTML file per page after the build, each with its own title and share tags.
function pageHeads() {
  return {
    name: 'page-heads',
    apply: 'build',
    writeBundle({ dir }) {
      const template = readFileSync(join(dir, 'index.html'), 'utf8')
      for (const { file, html } of buildStaticPages(template)) {
        const target = join(dir, file)
        mkdirSync(dirname(target), { recursive: true })
        writeFileSync(target, html)
      }
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), pageHeads()],
})
