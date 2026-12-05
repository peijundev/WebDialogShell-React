import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Demo app only. The library itself is built with `npm run build:lib`.
export default defineConfig({
  plugins: [react()],
  server: {
    // Keep the URL stable for the WebStorm JavaScript Debug configuration.
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
    strictPort: true,
  },
  build: {
    // Keep the demo output separate from the library's dist/.
    outDir: 'dist-demo',
    sourcemap: true,
  },
});
