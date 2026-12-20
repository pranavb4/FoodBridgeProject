import 'dotenv/config';
import mongoose from 'mongoose';
import { createApp } from './app.js';
import { dailyLimit } from './domain/rewards.js';
dailyLimit();
const port = process.env.PORT || 5000;
if (!process.env.MONGODB_URI || !process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32 || process.env.JWT_SECRET.startsWith('replace-')) {
  console.error('Configure MONGODB_URI and a JWT_SECRET of at least 32 characters in server/.env.');
  process.exit(1);
}
try {
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 15000 });
  if (process.env.NODE_ENV === 'production') {
    const hello = await mongoose.connection.db.command({ hello: 1 });
    if (!hello.setName && hello.msg !== 'isdbgrid') {
      throw new Error('Transactions require a replica set or sharded cluster.');
    }
  }
  const server = createApp().listen(port, '0.0.0.0', () => console.log(`FoodBridge API listening on port ${port}`));
  const shutdown = () => server.close(async () => { await mongoose.disconnect(); process.exit(0); });
  process.on('SIGINT', shutdown); process.on('SIGTERM', shutdown);
} catch (error) {
  console.error('Database startup failed. Check credentials, network access and replica set configuration.', error.name);
  process.exit(1);
}

