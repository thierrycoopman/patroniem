import tailwind from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'
export default defineConfig({
  publicDir: false,
  plugins: [react(), tailwind(), viteSingleFile()],
  build: { outDir: 'build', emptyOutDir: true, rollupOptions: { input: 'werkplaats.html' } },
})
