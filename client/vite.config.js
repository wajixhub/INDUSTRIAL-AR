import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api':       { target: 'https://localhost:3000', changeOrigin: true, secure: false },
      '/uploads':   { target: 'https://localhost:3000', changeOrigin: true, secure: false },
      '/socket.io': {
        target:      'https://localhost:3000',
        ws:          true,
        changeOrigin: true,
        secure:      false,
      },
    },
  },
});
