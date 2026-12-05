import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { networkInterfaces } from 'node:os';

// This machine's Wi-Fi/Ethernet address, so the registration QR works even when the menu is opened on localhost.
const lanIp = Object.values(networkInterfaces()).flat().find((a) => a.family === 'IPv4' && !a.internal)?.address || 'localhost';

export default defineConfig({
  plugins: [react()],
  define: { __LAN_IP__: JSON.stringify(lanIp) },
  // Dev only: forwards /api and /health to the Express server, so no CORS setup is needed.
  // host: true lets phones on the same Wi-Fi open the page, which is what the registration QR points them to.
  server: { host: true, proxy: Object.fromEntries(['/api', '/health'].map((path) => [path, process.env.API_URL || 'http://localhost:4000'])) },
});
