import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../src/app.js';
import { User } from '../src/models/index.js';
import { tokenFor } from '../src/middleware/auth.js';

process.env.NODE_ENV = 'production';
process.env.JWT_SECRET = 'production-test-fake-key-local-only';
delete process.env.CLIENT_ORIGIN;

async function serve(t) {
  const server = createApp().listen(0, '127.0.0.1');
  t.after(() => server.close());
  await new Promise(resolve => server.once('listening', resolve));
  return 'http://127.0.0.1:' + server.address().port;
}

test('production API defaults to same origin and private responses are not cached', async t => {
  const base = await serve(t);
  const response = await fetch(base + '/api/auth/me', { headers:{ origin:'https://example.org' } });
  assert.equal(response.status, 401);
  assert.equal(response.headers.get('access-control-allow-origin'), null);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(response.headers.get('x-powered-by'), null);
  assert.ok(response.headers.get('content-security-policy'));
  assert.equal((await fetch(base + '/api/health')).status, 503);
});

test('production rejects demo login, registration and old demo sessions', async t => {
  const user = { _id:'123', email:'donor@foodbridge.test' };
  t.mock.method(User, 'findById', async () => user);
  t.mock.method(User, 'findOne', () => ({ select: async () => user }));
  const base = await serve(t);
  const headers = { Authorization:'Bearer ' + tokenFor(user), 'Content-Type':'application/json' };
  const body = JSON.stringify({ email:user.email, password:'example123', role:'donor' });
  assert.equal((await fetch(base + '/api/auth/me', { headers })).status, 401);
  assert.equal((await fetch(base + '/api/auth/login', { method:'POST', headers, body })).status, 401);
  assert.equal((await fetch(base + '/api/auth/register', { method:'POST', headers, body })).status, 400);
});

test('unsupported and malformed request bodies return predictable errors', async t => {
  const base = await serve(t);
  const url = base + '/api/auth/login';
  assert.equal((await fetch(url, { method:'POST', body:'plain' })).status, 415);
  for (const body of ['{', '[]']) {
    const response = await fetch(url, { method:'POST', headers:{ 'Content-Type':'application/json' }, body });
    assert.equal(response.status, 400);
    assert.ok((await response.json()).message);
  }
});
