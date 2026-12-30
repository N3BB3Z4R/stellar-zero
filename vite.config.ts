import { defineConfig } from 'vite';
import { listos } from './src/run/ruta.ts';
/** La página dice cuántos mapas hay acabados: sale de la lista del viaje. */
const mapas = { name: 'mapas', transformIndexHtml: (h: string) => h.replaceAll('%MAPAS%', String(listos().length)) };
export default defineConfig({ base: './', cacheDir: process.env.CACHE_VITE || 'node_modules/.vite', plugins: [mapas], build: { target: 'esnext', chunkSizeWarningLimit: 3000, assetsInlineLimit: 0 }, server: { port: 5180, strictPort: true } });
