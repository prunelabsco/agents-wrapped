import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  root: 'web',
  base: './',
  plugins: [react()],
  server: { host: '127.0.0.1', port: 7072, strictPort: true },
  build: { outDir: '../dist/web', emptyOutDir: true, copyPublicDir: false },
});
