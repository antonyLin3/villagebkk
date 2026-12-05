import { checkHealth } from '../providers/health.provider.js';

// Controller: HTTP in, HTTP out. No logic here.
export function getHealth(req, res) {
  res.json(checkHealth());
}
