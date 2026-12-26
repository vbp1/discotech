import { defineConfig } from 'electron-vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  // The packaged app ships without node_modules, so main-process libraries are bundled.
  main: { build: { externalizeDeps: false } },
  preload: {},
  renderer: {
    plugins: [react()]
  }
})
