import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import auth from './routes/auth.js';
import donations from './routes/donations.js';
import platform from './routes/platform.js';
import { AppError } from './domain/policy.js';
export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }));
  app.use(express.json({ limit: '64kb' }));
  app.get('/api/health', (req,res) => res.json({ status: 'ok' }));
  app.use('/api/auth', rateLimit({ windowMs: 15 * 60 * 1000, limit: 50, standardHeaders: 'draft-7', legacyHeaders: false, message: { message: 'Too many sign-in attempts. Try again later.' } }), auth);
  app.use('/api/donations', donations);
  app.use('/api', platform);
  app.use('/api', (req,res) => res.status(404).json({ message: 'API route not found.' }));
  const dist = fileURLToPath(new URL('../../client/dist/', import.meta.url));
  if (existsSync(path.join(dist, 'index.html'))) {
    app.use(express.static(dist));
    app.get(/.*/, (req,res) => res.sendFile(path.join(dist, 'index.html')));
  }
  app.use((err,req,res,next) => {
    if (res.headersSent) return next(err);
    let status = err.status || 500, message = err.message;
    if (err.code === 11000) { status = 409; message = 'Duplicate record.'; }
    if (['ValidationError','CastError'].includes(err.name)) { status = 400; message = 'Invalid input.'; }
    if (err instanceof SyntaxError && 'body' in err) { status = 400; message = 'Invalid JSON.'; }
    if (status >= 500) { console.error(err); message = 'Unexpected server error. Please try again.'; }
    res.status(status).json({ message });
  });
  return app;
}
