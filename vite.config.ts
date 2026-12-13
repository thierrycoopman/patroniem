import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({
  plugins: [
    react(),
    {
      name: 'workshop-asset',
      apply: 'build',
      generateBundle() {
        this.emitFile({
          type: 'asset',
          fileName: 'api/_workshop.txt',
          source: readFileSync('build/werkplaats.html'),
        })
      },
    },
    {
      name: 'local-api',
      async configureServer(server) {
        const { handle } = await import('./server/local.ts')
        server.middlewares.use((req, res, next) => {
          const path = req.url?.split('?', 1)[0]
          if (path === '/api' || path?.startsWith('/api/')) return void handle(req, res)
          next()
        })
      },
    },
  ],
})
