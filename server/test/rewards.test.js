import test from 'node:test';
import assert from 'node:assert/strict';
import { dailyLimit, dayWindow, eligibleAmount } from '../src/domain/rewards.js';

test('IST midnight starts a fresh allowance across year boundaries', () => {
  const before = dayWindow(new Date('2026-12-31T18:29:59.999Z'));
  const after = dayWindow(new Date('2026-12-31T18:30:00Z'));
  assert.equal(before.$lt.toISOString(), '2026-12-31T18:30:00.000Z');
  assert.deepEqual(before.$lt, after.$gte);
});
test('a daily cap reduces the last payment without exceeding the per-donation limit', () => {
  assert.equal(eligibleAmount(90, 0, 50000), 30000);
  assert.equal(eligibleAmount(30, 30000, 50000), 20000);
  assert.equal(eligibleAmount(1, 50000, 50000), 0);
  assert.equal(eligibleAmount(5, 51000, 50000), 0);
});
test('whole rupees are converted to paise and invalid configuration fails', () => {
  assert.equal(dailyLimit('500'), 50000);
  for (const value of ['-1','0','1.2','NaN','']) assert.throws(() => dailyLimit(value));
});

import { batchWindow, sameFood, reviewInput } from '../src/domain/rewards.js';

test('review groups the same preparation minute, excluding the next minute', () => {
  const range = batchWindow(new Date('2026-12-20T12:30:59Z'));
  assert.equal(range.$gte.toISOString(), '2026-12-20T12:30:00.000Z');
  assert.equal(range.$lt.toISOString(), '2026-12-20T12:31:00.000Z');
});
test('food comparison tolerates spaces and case without merging different meals', () => {
  assert.ok(sameFood(' Rice   and dal ', 'rice AND Dal'));
  assert.equal(sameFood('Rice', 'Rice and dal'), false);
});
test('review requires a supported decision and concise reason', () => {
  assert.equal(reviewInput({decision:'Approved', reason:'  '}), null);
  assert.equal(reviewInput({decision:'Pending', reason:'test'}), null);
  assert.equal(reviewInput({decision:'Denied', reason:'x'.repeat(201)}), null);
  assert.equal(reviewInput({decision:'Denied', reason:' repeated '}).reason, 'repeated');
});
