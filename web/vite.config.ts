import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const target = process.env.TRACKERRT_API ?? 'http://localhost:8080';
const BUILD_ID = new Date().toISOString();

/** Emits /version.json so open tabs can detect a newer deployment and offer a reload. */
function versionFile(): Plugin {
  return {
    name: 'trt-version',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build: BUILD_ID }) });
    },
  };
}

export default defineConfig({
  plugins: [react(), versionFile()],
  define: { __BUILD_ID__: JSON.stringify(BUILD_ID) },
  server: {
    port: 5173,
    host: true,
    proxy: {
      '/api': target,
      '/uploads': target,
      '/socket.io': { target, ws: true },
    },
  },
  // MapLibre's worker is an ES module that imports the shared map code
  worker: { format: 'es' },
  build: {
    target: 'es2020',
    sourcemap: false,
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: { manualChunks: { leaflet: ['leaflet'], react: ['react', 'react-dom', 'react-router-dom'] } },
    },
  },
});
