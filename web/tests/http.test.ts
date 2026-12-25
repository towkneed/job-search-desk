import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { tmpdir } from 'node:os';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { request } from 'node:http';
import { server, host } from '../server/http';
import { sqlite } from '../server/sqlite';

test('real HTTP server rejects foreign writes and serves only build assets', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'desk-web-'));
  writeFileSync(join(dir, 'index.html'), 'desk');
  writeFileSync(join(dir, 'private.sqlite'), 'sample');
  const db = sqlite(':memory:');
  const app = server(dir, db, true);
  t.after(() => {
    app.close();
    db.close();
    rmSync(dir, {recursive: true, force: true});
  });
  app.listen(0, '127.0.0.1');
  await once(app, 'listening');
  const address = app.address();
  if (!address || typeof address === 'string') throw Error('No test port.');
  const port = address.port;
  function send(path: string, origin?: string) {
    return new Promise<number | undefined>((resolve, reject) => {
      const req = request({
        hostname: '127.0.0.1', port, path, method: origin ? 'POST' : 'GET',
        headers: {host, ...(origin ? {origin, 'Content-Type': 'application/json'} : {})}
      }, res => {
        res.resume();
        res.on('end', () => resolve(res.statusCode));
      });
      req.on('error', reject);
      req.end(origin ? JSON.stringify({record: {id:'DEMO-X', company:'Demo', role:'Tester'}}) : undefined);
    });
  }
  assert.equal(await send('/'), 200);
  assert.equal(await send('/private.sqlite'), 404);
  assert.equal(await send('/api/desk', 'https://demo.example'), 403);
  assert.deepEqual(await db.list(), []);
  assert.equal(await send('/api/desk', 'http://' + host), 200);
  assert.equal((await db.list()).length, 1);
});
