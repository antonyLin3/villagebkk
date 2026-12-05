import express from 'express';
import healthRouter from './routers/health.router.js';
import villageRouter from './routers/village.router.js';

const app = express();
app.use(express.json({ limit: '10kb' }));
app.use('/health', healthRouter);
app.use('/api', villageRouter);

// Errors thrown with a status carry a message meant for the participant; anything else is a bug.
app.use((err, req, res, next) => {
  if (!err.status) console.error(err);
  res.status(err.status ?? 500).json({ error: err.status ? err.message : 'Something went wrong.' });
});

const port = process.env.PORT || 4000; // 3000 is taken by the Pulsar API locally
// ponytail: on Vercel the app is a function (api/index.js) and the village lives in /tmp, so it resets when the function is recycled.
if (!process.env.VERCEL) app.listen(port, () => console.log(`villagebkk listening on :${port}`));
export default app;
