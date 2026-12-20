import assert from 'node:assert/strict';
import test from 'node:test';
import { dashboardData } from '../../client/src/dashboardData.js';

test('failed statistics do not hide actionable donations', async () => {
  const { data, failed } = await dashboardData(async path => {
    if (path === '/stats') throw new Error('Offline');
    return { donations: [{ name: 'Rice' }] };
  }, 'ngo');
  assert.equal(data.donations[0].name, 'Rice');
  assert.deepEqual(failed, ['stats']);
  assert.equal(data.stats.count, undefined);
});

test('session expiry takes precedence over other failures', async () => {
  await assert.rejects(dashboardData(async path => {
    throw { status: path === '/admin/users' ? 401 : 503 };
  }, 'admin'), { status: 401 });
});

test('administrators use the platform transaction feed without redundant calls', async () => {
  const paths = [];
  const { data } = await dashboardData(async path => {
    paths.push(path);
    return path === '/sponsorships' ? { rewards: [1] } : {};
  }, 'admin');
  assert.deepEqual(data.rewards, [1]);
  assert.ok(!paths.includes('/rewards'));
});
