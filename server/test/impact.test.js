import test from 'node:test';
import assert from 'node:assert/strict';
import { impactReport } from '../src/domain/impact.js';

const now = new Date('2026-12-31T18:30:00Z');
const report = role => impactReport({ role, _id: 'account' }, now);

test('impact is scoped before aggregation', () => {
  for (const [role, match] of Object.entries({
    donor: { donor: 'account' }, ngo: { ngo: 'account' }, sponsor: {}, admin: {}
  })) assert.deepEqual(report(role).pipeline[0], { $match: match });
  assert.throws(() => report('other'));
});

test('empty accounts have a full week of zeros across the IST year boundary', () => {
  const { pipeline, format } = report('ngo');
  const range = pipeline[1].$facet.daily[0].$match['distribution.checkedAt'];
  assert.equal(range.$gte.toISOString(), '2026-12-25T18:30:00.000Z');
  assert.equal(range.$lt.toISOString(), '2027-01-01T18:30:00.000Z');
  const { week, ...totals } = format({ totals: [], daily: [] });
  assert.deepEqual(totals, { count: 0, pickups: 0, completed: 0, servings: 0, rewards: 0 });
  assert.equal(week.length, 7);
  assert.ok(week.every(row => row.servings === 0));
  assert.equal(week[0].date, '2026-12-26');
  assert.equal(week[6].date, '2027-01-01');
});

test('daily records are ordered, zero filled and separate from lifetime totals', () => {
  const totals = { count: 5, pickups: 4, completed: 3, servings: 42, rewards: 900 };
  const { week, ...result } = report('donor').format({
    totals: [{ _id: null, ...totals }],
    daily: [{ _id: '2027-01-01', servings: 7 }, { _id: '2026-12-27', servings: 10 }]
  });
  assert.deepEqual(week.map(row => row.servings), [0,10,0,0,0,0,7]);
  assert.deepEqual(result, totals);
});
