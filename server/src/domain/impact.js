import { dayWindow } from './rewards.js';

export function impactScope(user) {
  if (user.role === 'donor') return { donor: user._id };
  if (user.role === 'ngo') return { ngo: user._id };
  if (['admin', 'sponsor'].includes(user.role)) return {};
  throw new Error('Unknown dashboard role');
}

export function impactReport(user, now) {
  const { $lt: end } = dayWindow(now);
  const day = 86400000;
  const start = new Date(end.getTime() - 7 * day);
  const distributed = { $eq: ['$status', 'Distributed'] };
  const pipeline = [
    { $match: impactScope(user) },
    { $facet: {
      totals: [{ $group: {
        _id: null,
        count: { $sum: 1 },
        pickups: { $sum: { $cond: ['$pickupVerifiedAt', 1, 0] } },
        completed: { $sum: { $cond: [distributed, 1, 0] } },
        servings: { $sum: { $cond: [distributed, '$distribution.servings', 0] } },
        rewards: { $sum: { $cond: [distributed, '$rewardPaise', 0] } }
      } }],
      daily: [
        { $match: { status: 'Distributed', 'distribution.checkedAt': { $gte: start, $lt: end } } },
        { $group: {
          _id: { $dateToString: { date: '$distribution.checkedAt', timezone: 'Asia/Kolkata', format: '%Y-%m-%d' } },
          servings: { $sum: '$distribution.servings' }
        } }
      ]
    } }
  ];

  function format({ totals, daily }) {
    const { count, pickups, completed, servings, rewards } = totals[0] ??
      { count: 0, pickups: 0, completed: 0, servings: 0, rewards: 0 };
    const week = Array.from({ length: 7 }, (_, index) => {
      // Noon keeps the ISO date on the same calendar day as IST.
      const date = new Date(start.getTime() + (index + 0.5) * day).toISOString().slice(0, 10);
      return { date, servings: daily.find(row => row._id === date)?.servings ?? 0 };
    });
    return { count, pickups, completed, servings, rewards, week };
  }

  return { pipeline, format };
}
