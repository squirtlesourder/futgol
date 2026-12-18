import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// El frontend nunca habla con MySQL: todas las peticiones pasan por /api.
// En producción nginx sirve dist/ y hace proxy inverso hacia la API FastAPI.
// En desarrollo Vite usa el proxy de abajo hacia uvicorn en 127.0.0.1:8000.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },
  preview: {
    port: 4173,
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
