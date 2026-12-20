import assert from 'node:assert/strict';

export async function checkDeployment(url) {
  const target = new URL(url);
  const local = ['localhost', '127.0.0.1'].includes(target.hostname);
  assert.ok(target.protocol === 'https:' || (local && target.protocol === 'http:'), 'Use an HTTPS service URL');
  assert.ok(!target.username && !target.password, 'Use a public URL without credentials');
  const get = path => fetch(new URL(path, target.origin), {
    redirect: 'error', signal: AbortSignal.timeout(90000)
  });
  const health = await get('/api/health');
  assert.equal(health.status, 200, 'Database health check failed');
  assert.equal((await health.json()).status, 'ok');
  const page = await get('/');
  assert.equal(page.status, 200);
  assert.ok(page.headers.get('content-security-policy'), 'Missing content security policy');
  const html = await page.text();
  assert.match(html, /id="root"/);
  const script = html.match(/src="(\/assets\/[\w.-]+\.js)"/)?.[1];
  assert.ok(script, 'Missing React bundle');
  const asset = await get(script);
  assert.equal(asset.status, 200);
  assert.match(asset.headers.get('content-type') ?? '', /javascript/);
  await asset.arrayBuffer();
  for (const path of ['/api/auth/me', '/api/admin/activity']) {
    const response = await get(path);
    assert.equal(response.status, 401, path + ' requires authentication');
    assert.match(response.headers.get('cache-control') ?? '', /no-store/);
  }
}

if (process.argv[1]?.endsWith('check-deployment.js')) {
  if (!process.argv[2]) throw new Error('Pass the deployed FoodBridge URL');
  await checkDeployment(process.argv[2]);
  console.log('Passed database health, React assets and protected API checks.');
}
