import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { User } from '../models/index.js';
import { cleanText, requireValue } from '../domain/policy.js';
import { authenticate, publicUser, tokenFor } from '../middleware/auth.js';
const router = Router();
router.post('/register', async (req, res) => {
  const { role, password } = req.body;
  requireValue(['donor', 'ngo', 'sponsor'].includes(role), 'Select a valid account type.');
  const email = cleanText(req.body.email, 'Email', 150).toLowerCase();
  requireValue(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email), 'Invalid email address.');
  requireValue(typeof password === 'string' && password.length >= 8 && Buffer.byteLength(password) <= 72, 'Password must contain 8–72 bytes.');
  const name = cleanText(req.body.name, 'Name', 100);
  const city = cleanText(req.body.city, 'City', 80);
  const registration = role === 'sponsor' ? '' : cleanText(req.body.registration, 'Registration / donor identification details', 150);
  requireValue(!(await User.exists({ email })), 'Email is already registered.', 409);
  const user = await User.create({ name, email, city, role, registration, passwordHash: await bcrypt.hash(password, 12), verified: role === 'sponsor' });
  res.status(201).json({ user: publicUser(user), token: tokenFor(user) });
});
router.post('/login', async (req, res) => {
  const email = cleanText(req.body.email, 'Email', 150).toLowerCase();
  requireValue(typeof req.body.password === 'string' && Buffer.byteLength(req.body.password) <= 72, 'Invalid credentials.', 401);
  const user = await User.findOne({ email }).select('+passwordHash');
  requireValue(user && await bcrypt.compare(req.body.password, user.passwordHash), 'Invalid email or password.', 401);
  res.json({ user: publicUser(user), token: tokenFor(user) });
});
router.get('/me', authenticate, (req, res) => res.json({ user: publicUser(req.user) }));
export default router;
