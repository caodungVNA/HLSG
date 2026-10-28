import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

// Group website (Nhóm 8): its own small React app with GSAP, Lenis and React Bits. Relative paths (base './') so the
// same build works at incident404.com/nhom/ and on GitLab Pages. `npm run build` puts it in dist/nhom.
export default defineConfig({
  root: path.resolve(__dirname, 'team'),
  base: './',
  plugins: [react()],
  build: {
    target: 'es2020',
    outDir: path.resolve(__dirname, 'dist/nhom'),
    emptyOutDir: true,
    sourcemap: false,
  },
});
