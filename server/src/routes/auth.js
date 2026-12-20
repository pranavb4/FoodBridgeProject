import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { Donation, User } from '../models/index.js';
import { cleanText, requireValue } from '../domain/policy.js';
import { authenticate, publicUser, tokenFor, demoBlocked } from '../middleware/auth.js';
const router = Router();
router.post('/register', async (req, res) => {
  const { role, password } = req.body;
  requireValue(['donor', 'ngo', 'sponsor'].includes(role), 'Select a valid account type.');
  const email = cleanText(req.body.email, 'Email', 150).toLowerCase();
  requireValue(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email), 'Invalid email address.');
  requireValue(typeof password === 'string' && password.length >= 8 && Buffer.byteLength(password) <= 72, 'Password must contain 8–72 bytes.');
  requireValue(!demoBlocked({ email }), 'Choose a different email address.');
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
  requireValue(user && !demoBlocked(user) && await bcrypt.compare(req.body.password, user.passwordHash), 'Invalid email or password.', 401);
  res.json({ user: publicUser(user), token: tokenFor(user) });
});
router.get('/me', authenticate, (req, res) => res.json({ user: publicUser(req.user) }));

router.patch('/me', authenticate, async (req, res) => {
  const name = cleanText(req.body.name, 'Name', 100);
  const city = cleanText(req.body.city, 'City', 80);
  const changes = { name, city };
  if (name !== req.user.name && ['donor', 'ngo'].includes(req.user.role)) {
    const now = new Date();
    const active = await Donation.exists({
      [req.user.role]: req.user._id,
      deadline: { $gt: now },
      $or: [
        { status: 'Collected' },
        { status: { $in: ['Available', 'Requested', 'Accepted'] },
          $or: [{ pickupDeadline: null }, { pickupDeadline: { $gt: now } }] }
      ]
    });
    requireValue(!active, 'Finish active donations before changing your name.', 409);
    changes.verified = false;
  }
  const user = await User.findOneAndUpdate(
    { _id: req.user._id, name: req.user.name, city: req.user.city },
    { $set: changes }, { returnDocument: 'after', runValidators: true }
  );
  requireValue(user, 'Profile has changed. Refresh and try again.', 409);
  res.json({ user: publicUser(user) });
});

router.patch('/password', authenticate, async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  requireValue(typeof currentPassword === 'string' && Buffer.byteLength(currentPassword) <= 72,
    'Enter your current password.');
  requireValue(typeof newPassword === 'string' && newPassword.length >= 8 && Buffer.byteLength(newPassword) <= 72,
    'Use at least 8 characters and at most 72 bytes.');
  requireValue(newPassword !== currentPassword, 'Choose a different password.');
  const account = await User.findById(req.user._id).select('+passwordHash');
  requireValue(account && await bcrypt.compare(currentPassword, account.passwordHash),
    'Current password is incorrect.', 403);
  const user = await User.findOneAndUpdate(
    { _id: account._id, passwordHash: account.passwordHash },
    { $set: { passwordHash: await bcrypt.hash(newPassword, 12) }, $inc: { sessionVersion: 1 } },
    { returnDocument: 'after' }
  );
  requireValue(user, 'Password already changed. Sign in again.', 409);
  res.json({ user: publicUser(user), token: tokenFor(user) });
});
export default router;
