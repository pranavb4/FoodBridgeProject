import test from 'node:test';
import assert from 'node:assert/strict';
import { cityPattern, localPickups } from '../src/domain/matching.js';

test('match whole cities with literal punctuation and flexible whitespace', () => {
  assert.ok(cityPattern(' New   Panvel ').test('new panvel'));
  assert.ok(!cityPattern('Panvel').test('New Panvel'));
  assert.ok(cityPattern('A (E.)').test('a (e.)'));
  assert.ok(!cityPattern('.*').test('Mumbai'));
});

test('filter by both deadlines before limiting and omit private details', () => {
  const now = new Date();
  const [scope, fields, cutoff, sort, limit] = localPickups('Panvel', now);
  assert.equal(scope.$match.status, 'Available');
  assert.equal(scope.$match.deadline.$gt, now);
  assert.equal(cutoff.$match.pickupDeadline.$gt, now);
  assert.equal(fields.$project.address, undefined);
  assert.equal(sort.$sort.pickupDeadline, 1);
  assert.equal(limit.$limit, 50);
});
