import test from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import { Donation, User } from '../src/models/index.js';
import { createApp } from '../src/app.js';
import { tokenFor } from '../src/middleware/auth.js';

process.env.JWT_SECRET = 'local-account-tests-only-secret-123456';
test('account changes protect roles and invalidate existing sessions', async t => {
  const user = { _id: '1', role: 'ngo', name: 'First', city: 'Mumbai', verified: true,
    passwordHash: await bcrypt.hash('old-test-value', 4), sessionVersion: 0 };
  t.mock.method(User, 'findById', () => ({ ...user, select: () => user }));
  t.mock.method(User, 'findOneAndUpdate', async (filter, update) => {
    assert.equal(filter._id, user._id);
    if (update.$inc) {
      assert.equal(filter.passwordHash, user.passwordHash);
      user.sessionVersion += update.$inc.sessionVersion;
    }
    return Object.assign(user, update.$set);
  });
  const server = createApp().listen(0, '127.0.0.1');
  t.after(() => server.close());
  await new Promise(resolve => server.once('listening', resolve));
  const token = tokenFor(user);
  const request = (path, body, key = token) => fetch(
    'http://127.0.0.1:' + server.address().port + '/api/auth/' + path, {
      method: body ? 'PATCH' : 'GET', body: JSON.stringify(body),
      headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }
    });
  assert.equal((await request('me', { name:'', city:'Mumbai' })).status, 400);
  let active = true;
  t.mock.method(Donation, 'exists', async filter => {
    assert.equal(filter.ngo, user._id);
    return active;
  });
  assert.equal((await request('me', { name:'Second', city:'Panvel' })).status, 409);
  active = false;
  const result = await (await request('me', { name:'Second', city:' Panvel ', role:'admin', verified:true })).json();
  assert.equal(result.user.role, 'ngo');
  assert.equal(result.user.verified, false);
  assert.equal(result.user.city, 'Panvel');
  assert.equal(result.user.passwordHash, undefined);
  const change = { currentPassword:'old-test-value', newPassword:'new-test-value' };
  assert.equal((await request('password', { ...change, currentPassword:'wrong' })).status, 403);
  assert.equal((await request('password', { ...change, newPassword:'short' })).status, 400);
  const updated = await (await request('password', change)).json();
  assert.ok(await bcrypt.compare(change.newPassword, user.passwordHash));
  assert.equal((await request('me')).status, 401);
  assert.equal((await request('me', undefined, updated.token)).status, 200);
});
