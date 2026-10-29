import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

// HLSG product landing page (incident404.com/gioi-thieu): its own small React app, plain CSS, no animation library.
// `npm run build` puts it in dist/gioi-thieu.
export default defineConfig({
  root: path.resolve(__dirname, 'landing'),
  base: './',
  plugins: [react()],
  build: {
    target: 'es2020',
    outDir: path.resolve(__dirname, 'dist/gioi-thieu'),
    emptyOutDir: true,
    sourcemap: false,
  },
});
