import { Health } from '../models/health.model.js';

// Provider: the logic. Add database/Redis checks here when the app has them.
export function checkHealth() {
  return new Health({ status: 'ok', uptime: process.uptime() });
}
