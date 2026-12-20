import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { requireValue } from './policy.js';

export const maxFailures = 5;
export const privateFields = '+pickupKey +pickupExpires +pickupFailures';

export function issuePickup(donation, now = new Date()) {
  const cutoff = Math.min(donation.pickupDeadline ?? donation.deadline, donation.deadline);
  requireValue(cutoff > now.getTime(), 'Pickup deadline passed.', 409);
  return {
    pickupKey: randomBytes(24).toString('hex'),
    pickupFailures: 0,
    pickupExpires: new Date(Math.min(cutoff, now.getTime() + 15 * 60000))
  };
}

// Bind the code to this assignment and a fresh server-only random value.
export function pickupCode(donation) {
  const context = ['foodbridge-pickup-v1', donation._id, donation.ngo, donation.pickupKey].join(':');
  const digest = createHmac('sha256', process.env.JWT_SECRET).update(context).digest();
  return String(digest.readUIntBE(0, 6) % 1000000).padStart(6, '0');
}

export function checkPickup(donation, code, now = new Date()) {
  requireValue(donation.status === 'Accepted', 'This pickup is no longer pending.', 409);
  requireValue(donation.pickupKey && donation.pickupExpires > now,
    'Ask the donor to generate a fresh pickup code.', 409);
  requireValue(donation.pickupFailures < maxFailures, 'Code locked. Ask the donor for a new code.', 429);
  requireValue(typeof code === 'string' && /^[0-9]{6}$/.test(code), 'Enter six digits.');
  return timingSafeEqual(Buffer.from(code), Buffer.from(pickupCode(donation)));
}

export function pickupMatch(donation, now = new Date()) {
  return {
    _id: donation._id, ngo: donation.ngo, status: 'Accepted',
    pickupKey: donation.pickupKey, pickupExpires: { $gt: now }, pickupFailures: { $lt: maxFailures }
  };
}
