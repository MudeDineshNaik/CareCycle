import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Vite configuration for CareCycle (development server, API proxy, production build, and Vitest)
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': 'http://localhost:3001',
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/test/setup.js',
  },
});

