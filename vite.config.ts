import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    port: 5173,
    strictPort: true,
  },
  preview: {
    port: 4173,
    strictPort: true,
  },
  build: {
    target: 'es2022',
    sourcemap: true,
    // Shaders and assets are imported as modules; keep output hashing predictable.
    assetsInlineLimit: 0,
    // Three.js is one large vendor chunk; keep the warning threshold meaningful.
    chunkSizeWarningLimit: 700,
  },
});
