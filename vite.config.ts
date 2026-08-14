import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Served from https://<user>.github.io/battleship/, so assets need that prefix.
export default defineConfig({
  base: '/battleship/',
  plugins: [react()],
});
