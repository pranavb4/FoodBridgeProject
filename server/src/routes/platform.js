import { Router } from 'express';
import { authenticate, allow, verified } from '../middleware/auth.js';
import { Sponsorship, Reward, Donation, User } from '../models/index.js';
import { cleanText, amountToPaise, requireValue } from '../domain/policy.js';
import { creditedToday } from '../services/rewards.js';
import { dailyLimit } from '../domain/rewards.js';
const router = Router();
router.use(authenticate);
router.get('/stats', async (req,res) => {
  const donations = req.user.role === 'donor' ? { donor: req.user._id } : req.user.role === 'ngo' ? { ngo: req.user._id } : {};
  const [count, completed, totals, funds, users] = await Promise.all([
    Donation.countDocuments(donations),
    Donation.countDocuments({ ...donations, status: 'Distributed' }),
    Donation.aggregate([{ $match: { ...donations, status: 'Distributed' } }, { $group: { _id: null, servings: { $sum: '$distribution.servings' }, rewards: { $sum: '$rewardPaise' } } }]),
    Sponsorship.aggregate([{ $match: req.user.role === 'sponsor' ? { sponsor: req.user._id } : {} }, { $group: { _id: null, amount: { $sum: '$amountPaise' }, remaining: { $sum: '$remainingPaise' } } }]),
    User.countDocuments({ role: 'ngo', verified: true })
  ]);
  const allowance = req.user.role === 'donor'
    ? { credited: await creditedToday(req.user._id, new Date()), limit: dailyLimit() }
    : undefined;
  res.json({ allowance, count, completed, servings: totals[0]?.servings ?? 0, rewards: totals[0]?.rewards ?? 0, funded: funds[0]?.amount ?? 0, remaining: funds[0]?.remaining ?? 0, ngos: users });
});
router.get('/sponsorships', allow('sponsor','admin'), async (req,res) => {
  const filter = req.user.role === 'sponsor' ? { sponsor: req.user._id } : {};
  const sponsorships = await Sponsorship.find(filter).populate('sponsor', 'name').sort({ createdAt: -1 }).limit(500);
  const rewards = await Reward.find({ sponsorship: { $in: sponsorships.map(s => s._id) } }).populate('donation', 'name distribution').sort({ createdAt: -1 }).limit(500);
  res.json({ sponsorships, rewards });
});
router.post('/sponsorships', allow('sponsor'), verified, async (req,res) => {
  const amountPaise = amountToPaise(req.body.amount);
  const sponsorship = await Sponsorship.create({ sponsor: req.user._id, title: cleanText(req.body.title, 'Campaign name', 100), amountPaise, remainingPaise: amountPaise });
  res.status(201).json({ sponsorship });
});
router.get('/rewards', allow('donor','admin'), async (req,res) => {
  const rewards = await Reward.find(req.user.role === 'donor' ? { donor: req.user._id } : {}).populate('donation', 'name distribution').sort({ createdAt: -1 }).limit(500);
  res.json({ rewards });
});
router.get('/admin/users', allow('admin'), async (req,res) => {
  res.json({ users: await User.find({ role: { $ne: 'admin' } }).sort({ createdAt: -1 }).limit(500) });
});
router.patch('/admin/users/:id/verify', allow('admin'), async (req,res) => {
  requireValue(typeof req.body.verified === 'boolean', 'Verification decision required.');
  const user = await User.findOneAndUpdate({ _id: req.params.id, role: { $in: ['donor','ngo'] } }, { verified: req.body.verified }, { new: true });
  requireValue(user, 'Account not found.', 404);
  res.json({ user });
});
export default router;
