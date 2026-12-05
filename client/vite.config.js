import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Dev only: forwards /api and /health to the Express server, so no CORS setup is needed.
  // host: true lets phones on the same Wi-Fi open the page, which is what the registration QR points them to.
  server: { host: true, proxy: Object.fromEntries(['/api', '/health'].map((path) => [path, process.env.API_URL || 'http://localhost:4000'])) },
});
