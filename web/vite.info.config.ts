import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

// /info: the HLSG product page and the Nhóm 8 group website in one small React app (plain CSS, no animation library; the 3D
// map opening is pre-rendered pictures, see scripts/render-info-scenes.mjs).
// Relative paths (base './') so the same build works at incident404.com/info/ and on GitLab Pages. Output: dist/info.
export default defineConfig({
  root: path.resolve(__dirname, 'info'),
  base: './',
  plugins: [react()],
  build: {
    target: 'es2020',
    outDir: path.resolve(__dirname, 'dist/info'),
    emptyOutDir: true,
    sourcemap: false,
  },
});
