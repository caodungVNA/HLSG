import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

// The standalone copy of /info: the same page as vite.info.config.ts, built so that scripts/export-info-html.mjs can fold
// it into one HTML file that opens from a disk, an e-mail or a USB stick – one script (no lazy chunks: a page opened
// from a file cannot load modules), fonts inlined (woff2 only; Cyrillic and Greek, never used on the page, left out).
// Output: dist/info-export, then exports/hlsg-info.html (`npm run export:info`).
export default defineConfig({
  root: path.resolve(__dirname, 'info'),
  base: './',
  plugins: [react()],
  build: {
    target: 'es2020',
    outDir: path.resolve(__dirname, 'dist/info-export'),
    emptyOutDir: true,
    sourcemap: false,
    cssCodeSplit: false,
    modulePreload: false,
    assetsInlineLimit: (file) => /\.woff2$/.test(file) && !/cyrillic|greek/.test(file),
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
});
