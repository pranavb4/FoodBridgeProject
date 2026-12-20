import test from 'node:test';
import assert from 'node:assert/strict';
import { alertsFor, inboxPipeline } from '../src/domain/notifications.js';
import { Donation, User } from '../src/models/index.js';
import { tokenFor } from '../src/middleware/auth.js';
import { createApp } from '../src/app.js';

const now = new Date('2026-12-20T12:00:00Z');
const donation = { donor: 'a', ngo: 'b', pickupDeadline: new Date(+now + 1800000) };

test('donation events reach the other participant', () => {
  for (const action of ['request', 'withdraw', 'collect', 'reject']) {
    assert.equal(alertsFor(action, donation)[0].recipient, 'a');
  }
  for (const action of ['accept', 'decline', 'cancel']) {
    assert.equal(alertsFor(action, donation)[0].recipient, 'b');
  }
  assert.deepEqual(alertsFor('cancel', { donor: 'a' }), []);
});

test('acceptance schedules one reminder per participant 15 minutes before pickup', () => {
  const [decision, ...reminders] = alertsFor('accept', donation, now);
  assert.equal(decision.at, now);
  assert.deepEqual(reminders.map(r => r.recipient), ['a', 'b']);
  for (const reminder of reminders) {
    assert.equal(+reminder.at, +now + 900000);
    assert.equal(reminder.pickupBy, donation.pickupDeadline);
  }
});

test('short notice and legacy deadlines schedule immediately', () => {
  const [, reminder] = alertsFor('accept', { donor: 'a', ngo: 'b', deadline: new Date(+now + 60000) }, now);
  assert.equal(+reminder.at, +now);
});

test('unfunded distribution never claims a reward credit', () => {
  assert.match(alertsFor('distribute', donation)[0].title, /without a reward/);
  assert.match(alertsFor('distribute', { ...donation, rewardPaise: 11000 })[0].title, /INR 110.00/);
});

test('after unwinding, inbox checks recipient, delivery time and active reminder window', () => {
  const stages = inboxPipeline('a', now);
  const filter = stages[3].$match;
  assert.equal(filter['alerts.recipient'], 'a');
  assert.equal(filter['alerts.at'].$lte, now);
  assert.deepEqual(filter.$or[1], { status: 'Accepted', 'alerts.pickupBy': { $gt: now } });
  assert.equal(stages.at(-1).$project.address, undefined);
});

async function inbox(t, role = 'ngo') {
  process.env.JWT_SECRET = 'test-only-secret-for-notification-route';
  const user = { _id: '000000000000000000000001', role };
  t.mock.method(User, 'findById', async () => user);
  const update = t.mock.method(Donation, 'updateMany', async () => ({}));
  const server = createApp().listen(0, '127.0.0.1');
  t.after(() => new Promise(resolve => server.close(resolve)));
  await new Promise(resolve => server.once('listening', resolve));
  const read = ids => fetch('http://127.0.0.1:' + server.address().port + '/api/notifications/read', {
    method: 'PATCH', headers: { Authorization: 'Bearer ' + tokenFor(user), 'Content-Type': 'application/json' },
    body: JSON.stringify({ ids })
  });
  return { read, update, user };
}

test('read receipts reject invalid IDs and restrict both document and array updates', async t => {
  const { read, update, user } = await inbox(t);
  assert.equal((await read(['invalid'])).status, 400);
  assert.equal((await read([])).status, 400);
  assert.equal((await read(['000000000000000000000002'])).status, 200);
  assert.equal(update.mock.calls.length, 1);
  const [match, , options] = update.mock.calls[0].arguments;
  assert.equal(match.alerts.$elemMatch.recipient, user._id);
  assert.equal(options.arrayFilters[0]['item.recipient'], user._id);
  assert.equal(options.arrayFilters[0]['item.readAt'], null);
});

test('sponsors cannot acknowledge donor alerts', async t => {
  const { read, update } = await inbox(t, 'sponsor');
  assert.equal((await read(['000000000000000000000002'])).status, 403);
  assert.equal(update.mock.calls.length, 0);
});
