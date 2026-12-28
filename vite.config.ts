import { defineConfig } from 'vite';
export default defineConfig({ base: './', build: { target: 'esnext', chunkSizeWarningLimit: 3000, assetsInlineLimit: 0 }, server: { port: 5180, strictPort: true } });
