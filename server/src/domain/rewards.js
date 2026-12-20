import { rewardFor } from './policy.js';

export function dailyLimit(value = process.env.DAILY_REWARD_RUPEES ?? '500') {
  const rupees = Number(value);
  if (!Number.isSafeInteger(rupees) || rupees < 1 || rupees > 1000000) {
    throw new Error('DAILY_REWARD_RUPEES must be a whole number from 1 to 1000000.');
  }
  return rupees * 100;
}

export function dayWindow(now) {
  const offset = 330 * 60000;
  const day = 86400000;
  const start = Math.floor((now.getTime() + offset) / day) * day - offset;
  return { $gte: new Date(start), $lt: new Date(start + day) };
}

export function eligibleAmount(servings, credited, limit = dailyLimit()) {
  return Math.min(rewardFor(servings), Math.max(0, limit - credited));
}

export function batchWindow(preparedAt) {
  const start = Math.floor(preparedAt.getTime() / 60000) * 60000;
  return { $gte: new Date(start), $lt: new Date(start + 60000) };
}

export function sameFood(a, b) {
  const normalize = value => value.normalize('NFKC').trim().toLowerCase().replace(/\s+/gu, ' ');
  return normalize(a) === normalize(b);
}

export function reviewInput({ decision, reason }) {
  if (!['Approved', 'Denied'].includes(decision) ||
      typeof reason !== 'string' || !reason.trim() || reason.trim().length > 200) return null;
  return { decision, reason: reason.trim() };
}
