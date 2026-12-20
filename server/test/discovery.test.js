import test from 'node:test';
import assert from 'node:assert/strict';
import { cityOptions, discover } from '../../client/src/discovery.js';

const now = Date.parse('2026-12-20T10:00:00Z');
const item = (name, city, minutes, status = 'Available') => ({
  name, city, status, pickupDeadline: new Date(now + minutes * 60000).toISOString()
});
const rice = item('Rice', ' Panvel ', 50);
const bread = item('Bread', 'New Panvel', 12);
const dal = item('Dal', 'PANVEL', 20, 'Requested');
const list = [rice, bread, dal];

test('one city option per normalized name including the NGO home city', () => {
  assert.deepEqual(cityOptions(list, 'Panvel'), ['New Panvel', 'Panvel']);
  assert.deepEqual(cityOptions([], 'Mumbai'), ['Mumbai']);
});
test('exact city matches distinguish Panvel from New Panvel', () => {
  assert.deepEqual(discover(list, {city:'panvel'}), [rice, dal]);
  assert.deepEqual(discover(list, {city:' NEW   PANVEL '}), [bread]);
});
test('city, search and status combine without mutating the input', () => {
  assert.deepEqual(discover(list, {city:'Panvel', query:' DAL ', status:'Requested'}), [dal]);
  assert.deepEqual(discover(list, {city:'Mumbai'}), []);
  assert.deepEqual(discover(list, {order:'pickup'}, now), [bread, dal, rice]);
  assert.deepEqual(list, [rice, bread, dal]);
});
test('past, exact-cutoff and collected items never outrank pending pickups', () => {
  const rest = [item('old','A',-1), item('now','B',0), item('done','C',1,'Collected')];
  const accepted = item('ready','D',2,'Accepted');
  assert.deepEqual(discover([...rest,rice,accepted], {order:'pickup'}, now), [accepted,rice,...rest]);
});
test('legacy dates, invalid dates and ties preserve a predictable order', () => {
  const legacy = {...rice, pickupDeadline:null, deadline:bread.pickupDeadline};
  const missing = {name:'unknown',status:'Available'};
  assert.deepEqual(discover([missing,legacy,rice,bread], {order:'pickup'},now), [legacy,bread,rice,missing]);
});
