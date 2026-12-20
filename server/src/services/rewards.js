import { User, Reward, Sponsorship } from '../models/index.js';
import { requireValue, rewardFor } from '../domain/policy.js';
import { dayWindow, eligibleAmount } from '../domain/rewards.js';

// A shared donor write forces simultaneous transactions to retry with a fresh ledger.
export async function lockDonor(donor, session) {
  const user = await User.findOneAndUpdate({ _id: donor, role: 'donor' },
    { $inc: { rewardRevision: 1 } }, { session, returnDocument: 'after', timestamps: false });
  requireValue(user, 'Donor account missing.', 409);
  return user;
}

export async function creditedToday(donor, now, session = null) {
  const [summary] = await Reward.aggregate([
    { $match: { donor, createdAt: dayWindow(now) } },
    { $group: { _id: null, total: { $sum: '$amountPaise' } } }
  ]).session(session);
  return summary?.total ?? 0;
}

// Call only inside a transaction after acquiring the donor write lock.
export async function credit(donation, user, session, now) {
  if (!donation.pickupVerifiedAt) return 'Pickup verification required. No reward issued.';
  if (!user.verified) return 'Donor verification required. No reward issued.';
  const total = await creditedToday(donation.donor, now, session);
  const servings = donation.distribution.servings;
  const amount = eligibleAmount(servings, total);
  if (!amount) return 'Daily donor reward limit reached';
  const fund = await Sponsorship.findOneAndUpdate(
    { remainingPaise: { $gte: amount } },
    { $inc: { remainingPaise: -amount } },
    { sort: { createdAt: 1, _id: 1 }, returnDocument: 'after', session });
  if (!fund) return 'No single sponsorship has sufficient funds';
  await Reward.create([{ donation: donation._id, donor: donation.donor,
    sponsorship: fund._id, amountPaise: amount, createdAt: now }], { session });
  donation.rewardPaise = amount;
  return amount < rewardFor(servings) ? 'Reward reduced to remaining daily allowance' : 'Simulated incentive recorded';
}
