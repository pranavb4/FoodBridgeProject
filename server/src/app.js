import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import { authenticate, verified } from './middleware/auth.js';
import auth from './routes/auth.js';
import donations from './routes/donations.js';
import reviews from './routes/reviews.js';
import notifications from './routes/notifications.js';
import platform from './routes/platform.js';
import { AppError } from './domain/policy.js';
export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  if (process.env.TRUST_PROXY === '1') app.set('trust proxy', 1);
  app.use(helmet());
  const origin = process.env.CLIENT_ORIGIN || (process.env.NODE_ENV === 'production' ? null : 'http://localhost:5173');
  if (origin) app.use(cors({ origin }));
  app.use('/api', (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  // Only authenticated donation writes need the larger photo payload.
  app.post(['/api/donations', '/api/donations/:id/action'], authenticate, verified, express.json({ limit: '4300kb' }));
  app.use(express.json({ limit: '64kb' }));
  app.use('/api', (req, res, next) => {
    if (['POST','PATCH','PUT'].includes(req.method)) {
      if (!req.is('application/json')) throw new AppError('Content-Type must be application/json.', 415);
      if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) throw new AppError('A JSON object is required.', 400);
    }
    next();
  });
  app.get('/api/health', (req,res) => {
    const connected = mongoose.connection.readyState === 1;
    res.status(connected ? 200 : 503).json({ status: connected ? 'ok' : 'database unavailable' });
  });
  app.use('/api/auth', rateLimit({ windowMs: 15 * 60 * 1000, limit: 50, standardHeaders: 'draft-7', legacyHeaders: false, message: { message: 'Too many sign-in attempts. Try again later.' } }), auth);
  app.use('/api/donations', donations);
  app.use('/api/notifications', notifications);
  app.use('/api/admin/reviews', reviews);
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
    if (status === 413) message = 'The upload is too large.';
    if (status >= 500) { console.error('Request failed', req.method, err.name, status); message = 'Unexpected server error. Please try again.'; }
    res.status(status).json({ message });
  });
  return app;
}

