import { Router } from 'express';
import mongoose from 'mongoose';
import { batchWindow, sameFood } from '../domain/rewards.js';
import { credit, lockDonor } from '../services/rewards.js';
import { Donation } from '../models/index.js';
import { allow, authenticate, verified } from '../middleware/auth.js';
import { ACTIVE, PICKUP_PENDING, cleanText, donationInput, ensureTransition, inspectInput, checkTemperature, requireValue } from '../domain/policy.js';
import { alertsFor } from '../domain/notifications.js';
import { mayViewPhoto } from '../domain/photos.js';
import { storePhoto, readPhoto, discardPhoto } from '../services/photos.js';
import { issuePickup, pickupCode, checkPickup, pickupMatch, privateFields, maxFailures } from '../domain/pickup.js';
const clearPickup = { pickupKey: 1, pickupExpires: 1, pickupFailures: 1 };
const router = Router();
router.use((req, res, next) => req.user ? next() : authenticate(req, res, next));
const own = (id, user) => String(id) === String(user._id);
const idCheck = id => requireValue(mongoose.isValidObjectId(id), 'Invalid donation ID.', 400);
// Check the applicable cutoff in the database as part of each conditional write.
function openUntil(status, now = new Date()) {
  const consumption = { deadline: { $gt: now } };
  if (status === 'Collected') return consumption;
  return { ...consumption, $or: [{ pickupDeadline: { $gt: now } }, { pickupDeadline: null }] };
}
async function expire(now = new Date()) {
  await Donation.updateMany({ status: { $in: ACTIVE }, deadline: { $lte: now } }, {
    $set: { status: 'Expired' }, $unset: clearPickup, $push: { history: { status: 'Expired', at: now, note: 'Consumption deadline passed' } }
  });
  await Donation.updateMany({ status: { $in: PICKUP_PENDING }, pickupDeadline: { $type: 'date', $lte: now } }, {
    $set: { status: 'Expired' }, $unset: clearPickup, $push: { history: { status: 'Expired', at: now, note: 'Pickup deadline passed before collection' } }
  });
}
function visible(d, user) {
  const data = d.toObject ? d.toObject() : d;
  delete data.pickupKey;
  delete data.pickupFailures;
  delete data.pickupExpires;
  delete data.foodImage;
  delete data.inspectionImage;
  if (!mayViewPhoto(user, data, 'inspection')) delete data.hasInspectionImage;
  if (!mayViewPhoto(user, data, 'food')) delete data.hasFoodImage;
  delete data.alerts;
  if (user.role !== 'admin') {
    if (user.role === 'donor' && data.review?.state) data.review = { state: data.review.state };
    else delete data.review;
  }
  data.pickupDeadline ??= data.deadline;
  const donor = data.donor?._id ?? data.donor;
  const ngo = data.ngo?._id ?? data.ngo;
  if (user.role !== 'admin' && !own(donor, user) && !(own(ngo, user) && ['Accepted','Collected','Distributed','Rejected'].includes(data.status))) delete data.address;
  return data;
}
const populated = q => q.populate('donor', 'name city').populate('ngo', 'name city');
router.get('/', async (req,res) => {
  await expire();
  let filter = {};
  if (req.user.role === 'donor') filter = { donor: req.user._id };
  if (req.user.role === 'ngo') filter = { $or: [{ status: 'Available' }, { ngo: req.user._id }] };
  if (req.user.role === 'sponsor') filter = { status: 'Distributed' };
  const data = await populated(Donation.find(filter)).sort({ createdAt: -1 }).limit(500);
  res.json({ donations: data.map(d => visible(d, req.user)) });
});
router.get('/:id/photos/:kind', async (req, res) => {
  const { id, kind } = req.params;
  idCheck(id);
  requireValue(['food', 'inspection'].includes(kind), 'Photo not found.', 404);
  const field = kind + 'Image';
  const donation = await Donation.findById(id).select('donor ngo status +' + field);
  requireValue(donation && mayViewPhoto(req.user, donation, kind) && donation[field], 'Photo not found.', 404);
  const bytes = await readPhoto(donation[field]);
  res.set('Cache-Control', 'private, no-store').type('image/png').send(Buffer.from(bytes));
});

router.post('/', allow('donor'), verified, async (req,res) => {
  const fields = donationInput(req.body);
  if (req.body.photo) {
    fields.foodImage = await storePhoto(req.body.photo);
    fields.hasFoodImage = true;
    if (fields.pickupDeadline <= new Date()) {
      await discardPhoto(fields.foodImage);
      requireValue(false, 'Pickup deadline passed during upload.', 409);
    }
  }
  const donation = await Donation.create({ ...fields, donor: req.user._id, history: [{ status: 'Available', by: req.user._id }] });
  res.status(201).json({ donation: visible(donation, req.user) });
});
router.patch('/:id', allow('donor'), verified, async (req,res) => {
  idCheck(req.params.id);
  const fields = donationInput(req.body);
  const donation = await Donation.findOneAndUpdate({ _id: req.params.id, donor: req.user._id, status: 'Available', ...openUntil('Available') }, { $set: fields }, { returnDocument: 'after', runValidators: true });
  requireValue(donation, 'Only your available donation before its pickup cutoff can be edited.', 409);
  res.json({ donation });
});
router.post('/:id/pickup-code', allow('donor'), verified, async (req, res) => {
  idCheck(req.params.id);
  const filter = { _id: req.params.id, donor: req.user._id, status: 'Accepted', ...openUntil('Accepted') };
  let item = await Donation.findOne(filter).select(privateFields);
  requireValue(item, 'No active pickup for this donation.', 404);
  if (req.body.renew === true) {
    const next = issuePickup(item);
    item = await Donation.findOneAndUpdate(
      { ...filter, pickupKey: item.pickupKey ?? null, ...openUntil('Accepted') },
      { $set: next }, { returnDocument: 'after' }).select(privateFields);
    requireValue(item, 'Pickup changed. Refresh and retry.', 409);
  }
  const available = item.pickupKey && item.pickupExpires > new Date() && item.pickupFailures < maxFailures;
  res.set('Cache-Control', 'private, no-store').json(available
    ? { code: pickupCode(item), expires: item.pickupExpires } : { needsRenewal: true });
});

router.post('/:id/action', verified, async (req,res) => {
  idCheck(req.params.id);
  await expire();
  const d = await Donation.findById(req.params.id, privateFields);
  requireValue(d, 'Donation not found.', 404);
  const { action } = req.body;
  const donor = req.user.role === 'donor' && own(d.donor, req.user);
  const ngo = req.user.role === 'ngo' && own(d.ngo, req.user);
  const set = {}, unset = {};
  let target, note;
  switch(action) {
    case 'request':
      requireValue(req.user.role === 'ngo', 'Only NGOs can request food.', 403);
      target = 'Requested'; set.ngo = req.user._id; set.requestAt = new Date(); break;
    case 'withdraw':
      requireValue(req.user.role === 'ngo', 'Only NGOs can withdraw requests.', 403);
      requireValue(d.status === 'Requested', 'Only pending requests can be withdrawn.', 409);
      requireValue(ngo, 'Only the requesting NGO can withdraw.', 403);
      target = 'Available';
      unset.ngo = 1;
      unset.requestAt = 1;
      note = 'NGO withdrew its request';
      break;
    case 'accept':
      requireValue(donor, 'Only the donor can accept.', 403);
      target = 'Accepted'; break;
    case 'decline':
      requireValue(donor && d.status === 'Requested', 'No pending request to decline.', 403);
      target = 'Available'; unset.ngo = 1; unset.requestAt = 1; note = 'Request declined'; break;
    case 'cancel':
      requireValue(donor, 'Only the donor can cancel.', 403);
      target = 'Cancelled'; note = cleanText(req.body.reason, 'Reason', 200); set.reason = note; break;
    case 'collect':
      requireValue(ngo, 'Only the assigned NGO can inspect and collect.', 403);
      target = 'Collected';
      ensureTransition(d.status, target);
      set.inspection = inspectInput(req.body, d);
      if (!checkPickup(d, req.body.code)) {
        const failed = await Donation.findOneAndUpdate(pickupMatch(d),
          { $inc: { pickupFailures: 1 } }, { returnDocument: 'after' }).select('+pickupFailures');
        requireValue(failed, 'Pickup changed or code locked. Refresh and retry.', 409);
        const left = maxFailures - failed.pickupFailures;
        requireValue(left > 0, 'Code locked. Ask the donor for a new code.', 429);
        requireValue(false, 'Incorrect code. Attempts remaining: ' + left + '.');
      }
      note = 'Pickup code verified';
      break;
    case 'reject':
      requireValue(ngo, 'Only the assigned NGO can reject after inspection.', 403);
      target = 'Rejected'; note = cleanText(req.body.reason, 'Reason', 200); set.reason = note; break;
    case 'distribute':
      requireValue(ngo, 'Only the assigned NGO can confirm distribution.', 403);
      ensureTransition(d.status, 'Distributed');
      requireValue(d.deadline > new Date(), 'Donation expired.', 409);
      requireValue(req.body.finalCheck === true, 'Confirm final food handling check.');
      const servings = Number(req.body.servings);
      requireValue(Number.isInteger(servings) && servings > 0 && servings <= d.servings, 'Enter the actual servings distributed.');
      const area = cleanText(req.body.area, 'Distribution area', 100);
      const temperature = d.holding === 'Shelf-stable' ? null : checkTemperature(req.body.temperature, d.holding, d.category);
      let completed;
      // MongoDB transaction: concurrent distribution attempts cannot both pay.
      await mongoose.connection.transaction(async session => {
        const current = await Donation.findOne({ _id: d._id, status: 'Collected', deadline: { $gt: new Date() }, ngo: req.user._id }).select('+alerts').session(session);
        requireValue(current, 'Donation is no longer eligible for distribution.', 409);
        const account = await lockDonor(current.donor, session);
        const now = new Date();
        requireValue(current.deadline > now, 'Donation expired.', 409);
        current.status = 'Distributed';
        current.distribution = { servings, area, temperature, checkedAt: now };
        // Check prior distributions under the donor lock, including pre-feature records.
        const prior = await Donation.find({
          donor: current.donor, status: 'Distributed', preparedAt: batchWindow(current.preparedAt)
        }).select('name').sort({ 'distribution.checkedAt': 1 }).session(session).lean();
        const match = prior.find(item => sameFood(item.name, current.name));
        let outcome;
        if (!current.pickupVerifiedAt) {
          outcome = 'Legacy collection without a verified pickup. No reward issued.';
          current.alerts.push({ recipient: current.donor, title: outcome, at: now });
        } else if (match) {
          current.review = { state: 'Pending', match: match._id };
          outcome = 'Distribution recorded. Reward awaiting review.';
          current.alerts.push({ recipient: current.donor, title: outcome, at: now });
        } else {
          outcome = await credit(current, account, session, now);
          current.alerts.push(...alertsFor(action, current, now));
        }
        current.history.push({ status: 'Distributed', by: req.user._id, note: outcome });
        await current.save({ session });
        completed = current;
      });
      return res.json({ donation: visible(completed, req.user) });
    default: requireValue(false, 'Invalid action.');
  }
  ensureTransition(d.status, target);
  set.status = target;
  const update = { $set: set, $push: { history: { status: target, by: req.user._id, at: new Date(), note } } };
  if (['collect','cancel','reject'].includes(action)) Object.assign(unset, clearPickup);
  if (Object.keys(unset).length) update.$unset = unset;
  // A withdrawn request can be replaced before a donor acts on an old screen.
  const match = { _id: d._id, status: d.status, ...openUntil(d.status) };
  if (d.ngo) match.ngo = d.ngo;
  if (['accept', 'decline', 'withdraw'].includes(action)) {
    requireValue(d.requestAt && req.body.requestAt === d.requestAt.toISOString(),
      'This request has changed. Refresh the donation and try again.', 409);
    match.ngo = d.ngo;
    match.requestAt = d.requestAt;
  }
  if (action === 'accept') Object.assign(set, issuePickup(d));
  const alerts = alertsFor(action, d);
  if (alerts.length) update.$push.alerts = { $each: alerts };
  if (['collect', 'reject'].includes(action) && req.body.photo) {
    set.inspectionImage = await storePhoto(req.body.photo);
    set.hasInspectionImage = true;
    Object.assign(match, openUntil(d.status));
  }
  if (action === 'collect') {
    const now = new Date();
    Object.assign(match, pickupMatch(d, now));
    set.pickupVerifiedAt = now;
  }
  const changed = await Donation.findOneAndUpdate(match, update, { returnDocument: 'after', runValidators: true });
  if (!changed) await discardPhoto(set.inspectionImage);
  requireValue(changed, 'Status changed or the deadline passed. Refresh and try again.', 409);
  res.json({ donation: visible(changed, req.user) });
});
export default router;
