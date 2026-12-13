import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({
  plugins: [
    react(),
    {
      name: 'local-api',
      async configureServer(server) {
        const { handle } = await import('./server/local.ts')
        server.middlewares.use((req, res, next) =>
          req.url?.startsWith('/api/') ? void handle(req, res) : next(),
        )
      },
    },
  ],
})
