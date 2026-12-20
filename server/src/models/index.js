import mongoose from 'mongoose';
const { Schema, model } = mongoose;
const ref = (modelName, required = true) => ({ type: Schema.Types.ObjectId, ref: modelName, required });
const userSchema = new Schema({
  verificationLog: { type: [{ by: ref('User'), at: Date, action: String, name: String }], select: false },
  sessionVersion: { type: Number, default: 0 },
  rewardRevision: { type: Number, default: 0, select: false },
  name: { type: String, required: true, trim: true }, email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ['donor','ngo','sponsor','admin'], required: true },
  city: { type: String, required: true }, registration: { type: String, default: '' },
  verified: { type: Boolean, default: false }
}, { timestamps: true });
const alertSchema = new Schema({
  recipient: ref('User'), title: { type: String, required: true },
  at: { type: Date, required: true }, pickupBy: Date, readAt: Date
});
const photoSchema = new Schema({ bytes: Buffer, cloudId: String }, { _id: false });
const donationSchema = new Schema({
  pickupKey: { type: String, select: false },
  pickupExpires: { type: Date, select: false },
  pickupFailures: { type: Number, select: false },
  pickupVerifiedAt: Date,
  foodImage: { type: photoSchema, select: false },
  inspectionImage: { type: photoSchema, select: false },
  hasFoodImage: Boolean, hasInspectionImage: Boolean,
  donor: ref('User'), name: String, category: String, holding: String, servings: Number,
  preparedAt: Date, pickupDeadline: Date, deadline: Date, temperature: Number, city: String, address: String, allergens: String,
  unserved: Boolean, cleanPackaging: Boolean, storageConfirmed: Boolean,
  status: { type: String, enum: ['Available','Requested','Accepted','Collected','Distributed','Rejected','Cancelled','Expired'], default: 'Available' },
  ngo: ref('User', false), requestAt: Date, inspection: {
    packaging: Boolean, appearance: Boolean, storage: Boolean, label: Boolean, transport: Boolean, temperature: Number, checkedAt: Date
  }, distribution: { servings: Number, area: String, temperature: Number, checkedAt: Date },
  reason: String, rewardPaise: { type: Number, default: 0 },
  review: {
    state: { type: String, enum: ['Pending', 'Approved', 'Denied'] },
    match: ref('Donation', false), reason: String, by: ref('User', false), at: Date
  },
  alerts: { type: [alertSchema], select: false },
  history: [{ status: String, by: ref('User', false), at: { type: Date, default: Date.now }, note: String }]
}, { timestamps: true });
donationSchema.index({ status: 1, deadline: 1 });
donationSchema.index({ status: 1, pickupDeadline: 1 });
donationSchema.index({ donor: 1, createdAt: -1 });
donationSchema.index({ donor: 1, status: 1, preparedAt: 1 });
donationSchema.index({ 'review.state': 1, 'distribution.checkedAt': 1 });
donationSchema.index({ ngo: 1 });
donationSchema.index({ 'alerts.recipient': 1 });
const sponsorshipSchema = new Schema({
  sponsor: ref('User'), title: { type: String, required: true }, amountPaise: Number, remainingPaise: Number
}, { timestamps: true });
sponsorshipSchema.index({ remainingPaise: 1, createdAt: 1 });
const rewardSchema = new Schema({
  donation: { ...ref('Donation'), unique: true }, donor: ref('User'), sponsorship: ref('Sponsorship'), amountPaise: Number
}, { timestamps: true });
rewardSchema.index({ donor: 1, createdAt: 1 });
export const User = model('User', userSchema);
export const Donation = model('Donation', donationSchema);
export const Sponsorship = model('Sponsorship', sponsorshipSchema);
export const Reward = model('Reward', rewardSchema);
