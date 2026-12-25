import test from 'node:test';
import assert from 'node:assert/strict';
import { createAppServer } from './index.mjs';
import { relayFleet } from './fleet.ts';

test('serves the Fleet GMC page', async () => {
  const server = createAppServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/`);
    assert.equal(response.status, 200);
    assert.match(await response.text(), /fleet-responsive-enhancements/);
    const manifest = await fetch(`http://127.0.0.1:${server.address().port}/manifest.webmanifest`);
    assert.equal((await manifest.json()).name, 'Fleet GMC');
    const icon = await fetch(`http://127.0.0.1:${server.address().port}/icon-192.png`);
    assert.equal(icon.headers.get('content-type'), 'image/png');
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});

test('relays a fleet data response from the configured integration', async () => {
  const request = new Request('http://localhost/api/fleet', {
    method: 'POST',
    body: JSON.stringify({ action: 'getFleet', token: 'test-session' }),
  });
  const response = await relayFleet(request, async (_url, options) => {
    assert.equal(JSON.parse(options.body).action, 'getFleet');
    return Response.json({ success: true, data: [] });
  });
  assert.deepEqual(await response.json(), { success: true, data: [] });
});
