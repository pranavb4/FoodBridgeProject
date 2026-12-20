import jwt from 'jsonwebtoken';
import { User } from '../models/index.js';
import { AppError } from '../domain/policy.js';
export function demoBlocked(user) {
  return process.env.NODE_ENV === 'production' && user?.email?.toLowerCase().endsWith('@foodbridge.test');
}
export function tokenFor(user) {
  return jwt.sign({ sub: String(user._id), version: user.sessionVersion ?? 0 }, process.env.JWT_SECRET, { expiresIn: '8h', algorithm: 'HS256' });
}
export async function authenticate(req, res, next) {
  const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
  if (!token) throw new AppError('Please sign in.', 401);
  let payload;
  try { payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] }); } catch { throw new AppError('Session expired or invalid. Please sign in again.', 401); }
  req.user = await User.findById(payload.sub);
  if (!req.user || demoBlocked(req.user)) throw new AppError('Account not found.', 401);
  if ((payload.version ?? 0) !== (req.user.sessionVersion ?? 0)) {
    throw new AppError('Password changed. Sign in again.', 401);
  }
  next();
}
export function allow(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) throw new AppError('You do not have permission.', 403);
    next();
  };
}
export function verified(req, res, next) {
  if (!req.user.verified) throw new AppError('Your account is awaiting admin verification.', 403);
  next();
}
export const publicUser = u => ({ id: u._id, name: u.name, email: u.email, role: u.role, city: u.city, verified: u.verified, registration: u.registration });
