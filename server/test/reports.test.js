import test from 'node:test';
import assert from 'node:assert/strict';
import { activityRows, donationRows, csv } from '../../client/src/reports.js';
import { User } from '../src/models/index.js';
import { createApp } from '../src/app.js';
import { tokenFor } from '../src/middleware/auth.js';

test('exports escape punctuation and formula prefixes and omit private fields', () => {
  const row = { subject: 'Food, "rice"', detail: ' =SUM(1)', address: 'private location' };
  const text = csv(activityRows([row]));
  assert.ok(text.includes('"Food, ""rice"""'));
  assert.ok(text.includes("' =SUM(1)"));
  assert.ok(!text.includes(row.address));
});

test('donation CSV distinguishes offered and served portions and converts paise', () => {
  const row = { servings: 12, distribution: { servings: 9 }, rewardPaise: 9050, status: 'Distributed' };
  assert.deepEqual(donationRows([row])[1].slice(-3), [12, 9, '90.50']);
  assert.equal(donationRows([{...row, status:'Collected'}])[1][6], 0);
});

test('restrict reports and matching by role and reject stale admin decisions', async t => {
  process.env.JWT_SECRET = 'testing-only-reports-secret-key-123';
  const user = { _id: '1', verified: true, role: 'donor' };
  t.mock.method(User, 'findById', async () => user);
  t.mock.method(User, 'findOneAndUpdate', async (filter, update) => {
    assert.equal(filter.name, 'Original');
    assert.equal(filter.verified, false);
    assert.equal(update.$push.verificationLog.by, '1');
    return null;
  });
  const server = createApp().listen(0, '127.0.0.1');
  t.after(() => server.close());
  await new Promise(resolve => server.once('listening', resolve));
  const base = 'http://127.0.0.1:' + server.address().port + '/api';
  const headers = { Authorization: 'Bearer ' + tokenFor(user), 'Content-Type':'application/json' };
  assert.equal((await fetch(base + '/admin/activity', { headers })).status, 403);
  user.role = 'admin';
  assert.equal((await fetch(base + '/matches', { headers })).status, 403);
  const response = await fetch(base + '/admin/users/2/verify', {
    headers, method:'PATCH', body: JSON.stringify({ name:'Original', verified:true })
  });
  assert.equal(response.status, 409);
});
