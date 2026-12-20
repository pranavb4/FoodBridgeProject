import { Router } from 'express';
import { Donation } from '../models/index.js';
import { authenticate, allow } from '../middleware/auth.js';
import { requireValue } from '../domain/policy.js';
import { inboxPipeline } from '../domain/notifications.js';

const router = Router();
router.use(authenticate, allow('donor', 'ngo'));
router.get('/', async (req, res) => {
  const items = await Donation.aggregate(inboxPipeline(req.user._id));
  res.set('Cache-Control', 'no-store').json({ items });
});

router.patch('/read', async (req, res) => {
  const { ids } = req.body;
  requireValue(Array.isArray(ids) && ids.length > 0 && ids.length <= 50 &&
    ids.every(id => typeof id === 'string' && /^[a-f0-9]{24}$/i.test(id)),
    'Choose between 1 and 50 valid notifications.');
  const now = new Date();
  const recipient = req.user._id;
  // Only acknowledge the visible batch, leaving newly arrived items unread.
  await Donation.updateMany(
    { alerts: { $elemMatch: { recipient, _id: { $in: ids } } } },
    { $set: { 'alerts.$[item].readAt': now } },
    { timestamps: false, arrayFilters: [{
      'item.recipient': recipient, 'item._id': { $in: ids },
      'item.readAt': null, 'item.at': { $lte: now }
    }] }
  );
  res.json({ ok: true });
});
export default router;
