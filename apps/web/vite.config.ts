import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const proxy = {
  '/socket.io': {
    target: process.env.SERVER_URL ?? 'http://localhost:3001',
    ws: true,
  },
};

// host: true — phones on the same Wi-Fi have to reach this server
export default defineConfig({
  // `pnpm check` opens a second Vite: it must not share files with the one from `pnpm dev`
  ...(process.env.VITE_CACHE_DIR ? { cacheDir: process.env.VITE_CACHE_DIR } : {}),
  plugins: [react()],
  server: { port: 5173, host: true, proxy },
  preview: { port: 4173, host: true, proxy },
});
