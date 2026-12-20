import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { User, Donation, Sponsorship } from './models/index.js';
const email = process.env.ADMIN_EMAIL;
const password = process.env.ADMIN_PASSWORD;
if (process.argv.includes('--demo') && process.env.NODE_ENV === 'production') {
  throw new Error('Demo seeding is not permitted in production.');
}
if (!process.env.MONGODB_URI || !email || !password || password.length < 12 || Buffer.byteLength(password) > 72 || password.startsWith('replace-')) throw new Error('Set MongoDB URI and a strong ADMIN_EMAIL / ADMIN_PASSWORD in server/.env.');
await mongoose.connect(process.env.MONGODB_URI);
try {
  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing && existing.role !== 'admin') throw new Error('Admin email is already used by a non-admin account.');
  if (!existing) await User.create({ name: 'FoodBridge Admin', email, passwordHash: await bcrypt.hash(password,12), role: 'admin', city: 'Panvel', verified: true });
  console.log('Admin account ready. Existing account passwords are not changed.');
  if (process.argv.includes('--demo')) {
    for (const [role,name] of [['donor','Green Table Kitchen'],['ngo','Helping Hands Foundation'],['sponsor','Community Impact Fund']]) {
      const demoEmail = role + '@foodbridge.test';
      await User.updateOne({ email: demoEmail }, { $setOnInsert: { name, role, email: demoEmail, passwordHash: await bcrypt.hash('DemoOnly123!',12), city: 'Panvel', verified: true, registration: 'Demo only' } }, { upsert: true });
    }
    const donor = await User.findOne({ email: 'donor@foodbridge.test' });
    const sponsor = await User.findOne({ email: 'sponsor@foodbridge.test' });
    if (!(await Donation.exists({ donor: donor._id, status: 'Available', deadline: { $gt: new Date() } }))) {
      await Donation.create({ donor: donor._id, name: 'Sealed rice packs', category: 'Packaged', holding: 'Shelf-stable', servings: 24, preparedAt: new Date(), pickupDeadline: new Date(Date.now()+43200000), deadline: new Date(Date.now()+86400000), city: 'Panvel', address: 'Demo pickup point', allergens: 'Rice (demo label)', unserved: true, cleanPackaging: true, storageConfirmed: true, history: [{ status: 'Available', by: donor._id }] });
    }
    if (!(await Sponsorship.exists({ sponsor: sponsor._id }))) await Sponsorship.create({ sponsor: sponsor._id, title: 'Community meals (demo)', amountPaise: 100000, remainingPaise: 100000 });
    console.log('Demo accounts: donor@foodbridge.test, ngo@foodbridge.test, sponsor@foodbridge.test; password DemoOnly123! (local demo only).');
  }
} finally { await mongoose.disconnect(); }
