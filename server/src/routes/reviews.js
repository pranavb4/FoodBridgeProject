import { Router } from 'express';
import mongoose from 'mongoose';
import { Donation } from '../models/index.js';
import { allow, authenticate } from '../middleware/auth.js';
import { requireValue } from '../domain/policy.js';
import { reviewInput } from '../domain/rewards.js';
import { credit, lockDonor } from '../services/rewards.js';

const router = Router();
router.use(authenticate, allow('admin'));
const fields = 'name city preparedAt distribution.servings distribution.area distribution.checkedAt rewardPaise';

router.get('/', async (req, res) => {
  const reviews = await Donation.find({ 'review.state': 'Pending' })
    .select(fields + ' donor review.match')
    .populate('donor', 'name')
    .populate('review.match', fields)
    .sort({ 'distribution.checkedAt': 1 }).limit(50);
  res.json({ reviews });
});

router.patch('/:id', async (req, res) => {
  requireValue(mongoose.isObjectIdOrHexString(req.params.id), 'Invalid donation ID.');
  const input = reviewInput(req.body);
  requireValue(input, 'Choose a decision and provide a reason (1–200 characters).');
  const result = await mongoose.connection.transaction(async session => {
    const donation = await Donation.findOne({
      _id: req.params.id, status: 'Distributed', 'review.state': 'Pending', rewardPaise: 0
    }).select('+alerts').session(session);
    requireValue(donation, 'This reward is no longer awaiting review.', 409);
    const approved = input.decision === 'Approved';
    const user = approved ? await lockDonor(donation.donor, session) : null;
    const now = new Date();
    let outcome = 'Reward denied after review';
    if (approved) {
      outcome = await credit(donation, user, session, now);
      requireValue(donation.rewardPaise > 0, outcome + '. Review remains pending.', 409);
    }
    Object.assign(donation.review, {
      state: input.decision, reason: input.reason, by: req.user._id, at: now
    });
    const title = approved
      ? 'Reward approved: INR ' + (donation.rewardPaise / 100).toFixed(2) + ' simulated credit'
      : outcome;
    donation.alerts.push({ recipient: donation.donor, title, at: now });
    donation.history.push({ status: 'Distributed', by: req.user._id, note: title });
    await donation.save({ session });
    return { outcome, rewardPaise: donation.rewardPaise };
  });
  res.json(result);
});
export default router;
