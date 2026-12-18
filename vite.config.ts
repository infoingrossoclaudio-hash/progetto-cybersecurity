import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Percorsi relativi: la stessa build funziona in locale e su GitHub Pages
  // (https://<utente>.github.io/progetto-cybersecurity/)
  base: './',
  build: {
    sourcemap: false,
  },
  server: {
    port: 5173
  }
});
