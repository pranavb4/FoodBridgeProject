import { Router } from 'express';
import { authenticate, allow, verified } from '../middleware/auth.js';
import { Sponsorship, Reward, Donation, User } from '../models/index.js';
import { cleanText, amountToPaise, requireValue } from '../domain/policy.js';
import { creditedToday } from '../services/rewards.js';
import { dailyLimit } from '../domain/rewards.js';
import { impactReport } from '../domain/impact.js';
import { cityPattern, localPickups } from '../domain/matching.js';
const router = Router();
router.use(authenticate);
router.get('/matches', allow('ngo', 'donor'), verified, async (req, res) => {
  const { role, city } = req.user;
  const matches = role === 'ngo'
    ? await Donation.aggregate(localPickups(city, new Date()))
    : await User.find({ role: 'ngo', verified: true, city: cityPattern(city) })
      .select('name city').sort({ name: 1, _id: 1 }).limit(50);
  res.json({ city, matches });
});

router.get('/stats', async (req,res) => {
  const now = new Date();
  const report = impactReport(req.user, now);
  const [[impact], funds, users] = await Promise.all([
    Donation.aggregate(report.pipeline),
    Sponsorship.aggregate([{ $match: req.user.role === 'sponsor' ? { sponsor: req.user._id } : {} }, { $group: { _id: null, amount: { $sum: '$amountPaise' }, remaining: { $sum: '$remainingPaise' } } }]),
    User.countDocuments({ role: 'ngo', verified: true })
  ]);
  const allowance = req.user.role === 'donor'
    ? { credited: await creditedToday(req.user._id, now), limit: dailyLimit() }
    : undefined;
  res.json({ allowance, ...report.format(impact), funded: funds[0]?.amount ?? 0, remaining: funds[0]?.remaining ?? 0, ngos: users });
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
router.get('/admin/activity', allow('admin'), async (req, res) => {
  const [events, accounts, donations] = await Promise.all([
    Donation.aggregate([
      { $unwind: '$history' },
      { $project: {
        subject: '$name', at: '$history.at', actor: '$history.by',
        action: '$history.status', detail: '$history.note', eventId: '$history._id'
      } },
      { $sort: { at: -1, eventId: -1 } }, { $limit: 500 }
    ]),
    User.aggregate([
      { $unwind: '$verificationLog' },
      { $project: {
        subject: '$verificationLog.name', at: '$verificationLog.at', actor: '$verificationLog.by',
        action: '$verificationLog.action', eventId: '$verificationLog._id'
      } },
      { $sort: { at: -1, eventId: -1 } }, { $limit: 500 }
    ]),
    Donation.find().select('name city status servings distribution.servings rewardPaise createdAt')
      .sort({ createdAt: -1, _id: -1 }).limit(500).lean()
  ]);
  const activity = [...events, ...accounts].sort((a,b) => b.at - a.at).slice(0, 500);
  const actors = await User.find({ _id: { $in: activity.map(row => row.actor).filter(Boolean) } })
    .select('name').lean();
  const names = new Map(actors.map(user => [String(user._id), user.name]));
  for (const row of activity) {
    row.actorName = row.actor ? names.get(String(row.actor)) ?? 'Unknown' : 'System';
  }
  res.set('Cache-Control', 'no-store').json({ activity, donations });
});

router.get('/admin/users', allow('admin'), async (req,res) => {
  res.json({ users: await User.find({ role: { $ne: 'admin' } }).sort({ createdAt: -1 }).limit(500) });
});
router.patch('/admin/users/:id/verify', allow('admin'), async (req,res) => {
  requireValue(typeof req.body.verified === 'boolean', 'Verification decision required.');
  const name = cleanText(req.body.name, 'Reviewed name', 100);
  const verified = req.body.verified;
  const entry = { by: req.user._id, at: new Date(), action: verified ? 'Verified' : 'Revoked', name };
  const user = await User.findOneAndUpdate(
    { _id: req.params.id, name, verified: !verified, role: { $in: ['donor','ngo'] } },
    { $set: { verified }, $push: { verificationLog: entry } }, { returnDocument: 'after' }
  );
  requireValue(user, 'Account changed. Refresh and review the details again.', 409);
  res.json({ user });
});
export default router;
