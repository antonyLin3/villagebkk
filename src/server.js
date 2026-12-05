import express from 'express';
import healthRouter from './routers/health.router.js';

const app = express();
app.use(express.json());
app.use('/health', healthRouter);

const port = process.env.PORT || 4000; // 3000 is taken by the Pulsar API locally
app.listen(port, () => console.log(`villagebkk listening on :${port}`));
