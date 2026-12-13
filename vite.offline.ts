import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'
// `build/` also holds the precompiled schema validators, so the workshop build must not empty it.
export default defineConfig({
  publicDir: false,
  plugins: [react(), viteSingleFile()],
  build: { outDir: 'build', emptyOutDir: false, rolldownOptions: { input: 'werkplaats.html' } },
})
