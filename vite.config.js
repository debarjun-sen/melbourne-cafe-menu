import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'
// Default build: normal files (best for GitHub Pages / phones). SINGLE=1 builds one self-contained HTML file.
const single = !!process.env.SINGLE
export default defineConfig({ base: './', plugins: [react(), ...(single ? [viteSingleFile()] : [])], build: { target: 'es2019', assetsInlineLimit: single ? 100000000 : 4096 } })
