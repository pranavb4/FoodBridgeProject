import test from 'node:test';
import assert from 'node:assert/strict';
import { User, Donation } from '../src/models/index.js';
import { tokenFor } from '../src/middleware/auth.js';
import { createApp } from '../src/app.js';

const requestAt = new Date('2026-10-10T10:00:00Z');
const donationId = '000000000000000000000001';

// Run the real Express router and authentication middleware with isolated model stubs.
async function exercise(t, overrides = {}) {
  process.env.JWT_SECRET = 'test-only-secret-for-request-api-tests';
  const user = { _id: 'ngo-a', role: 'ngo', verified: true, ...overrides.user };
  const record = {
    _id: donationId, status: 'Requested', ngo: 'ngo-a', donor: 'donor',
    requestAt, address: 'Private address', ...overrides.record
  };
  t.mock.method(User, 'findById', async () => user);
  t.mock.method(Donation, 'updateMany', async () => ({}));
  t.mock.method(Donation, 'findById', async () => record);
  const write = t.mock.method(Donation, 'findOneAndUpdate', async () =>
    overrides.conflict ? null : { _id: donationId, status: 'Available', donor: 'donor', address: record.address });
  const server = createApp().listen(0, '127.0.0.1');
  t.after(() => new Promise(resolve => server.close(resolve)));
  await new Promise((resolve, reject) => server.once('listening', resolve).once('error', reject));
  const response = await fetch('http://127.0.0.1:' + server.address().port + '/api/donations/' + donationId + '/action', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + tokenFor(user), 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'withdraw', requestAt, ...overrides.body })
  });
  return { status: response.status, body: await response.json(), calls: write.mock.calls };
}

test('withdrawal clears the assignment and preserves a history entry', async t => {
  const result = await exercise(t);
  assert.equal(result.status, 200);
  assert.equal(result.body.donation.address, undefined);
  const [filter, update] = result.calls[0].arguments;
  assert.equal(filter.ngo, 'ngo-a');
  assert.equal(filter.status, 'Requested');
  assert.equal(filter.requestAt, requestAt);
  assert.ok(filter.$or[0].pickupDeadline.$gt instanceof Date);
  assert.equal(update.$set.status, 'Available');
  assert.deepEqual(update.$unset, { ngo: 1, requestAt: 1 });
  assert.equal(update.$push.history.by, 'ngo-a');
});
test('a different NGO cannot release the request', async t => {
  const result = await exercise(t, { user: { _id: 'ngo-b' } });
  assert.equal(result.status, 403);
  assert.equal(result.calls.length, 0);
});
test('accepted pickups cannot be withdrawn', async t => {
  const result = await exercise(t, { record: { status: 'Accepted' } });
  assert.equal(result.status, 409);
  assert.equal(result.calls.length, 0);
});
test('a stale donor acceptance cannot approve the next request', async t => {
  const result = await exercise(t, { user: { _id: 'donor', role: 'donor' },
    body: { action: 'accept', requestAt: new Date(0) } });
  assert.equal(result.status, 409);
  assert.equal(result.calls.length, 0);
});
test('a lost race or cutoff during the write returns a conflict', async t => {
  const result = await exercise(t, { conflict: true });
  assert.equal(result.status, 409);
  assert.equal(result.calls.length, 1);
});

test('donor approval for a previous NGO cannot accept a replacement claim', async t => {
  const result = await exercise(t, {
    user: { _id: 'donor', role: 'donor' },
    record: { ngo: 'ngo-b', requestAt: new Date(requestAt.getTime() + 1000) },
    body: { action: 'accept', requestAt }
  });
  assert.equal(result.status, 409);
  assert.equal(result.calls.length, 0);
});
