import test from 'node:test';
import assert from 'node:assert/strict';
import { Reward, Sponsorship } from '../src/models/index.js';
import { credit } from '../src/services/rewards.js';

function setup(t, total, funded = true) {
  process.env.DAILY_REWARD_RUPEES = '500';
  const session = {};
  const donation = { pickupVerifiedAt: new Date(), donor: 'donor', _id: 'meal', distribution: { servings: 30 }, rewardPaise: 0 };
  t.mock.method(Reward, 'aggregate', () => ({ session: async () => [{ total }] }));
  const debit = t.mock.method(Sponsorship, 'findOneAndUpdate', async () => funded ? { _id: 'campaign' } : null);
  const insert = t.mock.method(Reward, 'create', async () => []);
  return { debit, insert, donation, session,
    run: (verified = true) => credit(donation, { verified }, session, new Date()) };
}

test('ledger and sponsorship debit use the same partial amount and session', async t => {
  const { debit, insert, donation, session, run } = setup(t, 35000);
  await run();
  assert.equal(donation.rewardPaise, 15000);
  assert.equal(debit.mock.calls[0].arguments[1].$inc.remainingPaise, -15000);
  assert.equal(debit.mock.calls[0].arguments[2].session, session);
  assert.equal(insert.mock.calls[0].arguments[0][0].amountPaise, 15000);
  assert.equal(insert.mock.calls[0].arguments[1].session, session);
});
test('unverified donors or exhausted daily limits leave funds untouched', async t => {
  const { debit, insert, run } = setup(t, 50000);
  assert.match(await run(false), /verification/);
  assert.match(await run(), /limit/);
  assert.equal(debit.mock.callCount(), 0);
  assert.equal(insert.mock.callCount(), 0);
});
test('insufficient funds leave no ledger entry', async t => {
  const { insert, run, donation } = setup(t, 0, false);
  assert.match(await run(), /sufficient funds/);
  assert.equal(insert.mock.callCount(), 0);
  assert.equal(donation.rewardPaise, 0);
});
