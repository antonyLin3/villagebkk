import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Dev only: forwards /health to the Express server, so no CORS setup is needed.
  server: { proxy: { '/health': process.env.API_URL || 'http://localhost:4000' } },
});
