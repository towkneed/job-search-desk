import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { sqlite } from '../server/sqlite';
import { api } from '../server/api';
import { allowed, host } from '../server/http';
import { handleMcp } from '../sites/mcp';
import { hosted } from '../sites/adapter';
import { demoJobs } from '../../examples/demo.mts';
const key = 'ab'.repeat(16);

function req(path = '/api/desk', method = 'GET', body?: unknown) {
  return new Request('http://' + host + path, {
    method,
    headers: {
      'content-type': 'application/json'
    },
    body: JSON.stringify(body)
  });
}
test('blank desk, persistent job, stale revision and safe linking', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'desk-'));
  const path = join(dir, 'test.sqlite');
  let db = sqlite(path);
  t.after(() => {
    db.close();
    rmSync(dir, {
      recursive: true,
      force: true
    });
  });
  assert.deepEqual(await db.list(), []);
  const draft = {
    ...demoJobs()[0],
    rev: 0,
    notes: 'do not include in sync',
    resume: 'private.pdf'
  };
  const create = req('/api/desk', 'POST', {
    record: draft
  });
  assert.equal((await api(create.clone(), db)).status, 200);
  assert.equal((await api(create, db)).status, 409);
  db.close();
  db = sqlite(path);
  const patch = {
    job: draft.id,
    kind: 'resume',
    key,
    previous: ''
  };
  const send = (data: unknown) => api(req('/api/desk', 'PATCH', data), db);
  assert.equal((await send({
    ...patch,
    job: 'wrong-job'
  })).status, 404);
  assert.equal((await send({
    ...patch,
    key: 'file:///somewhere'
  })).status, 400);
  assert.equal((await send({
    ...patch,
    notes: 'ignore'
  })).status, 400);
  assert.equal((await send(patch)).status, 200);
  assert.equal((await send(patch)).status, 200);
  assert.equal((await send({
    ...patch,
    key: 'cd'.repeat(16)
  })).status, 409);
  const [saved] = await db.list();
  assert.equal(saved.rev, 2);
  assert.equal(saved.localResume, key);
  assert.equal(saved.notes, draft.notes);
  const sync = await api(req('/api/interview-ids?request=' + key), db);
  const data = await sync.text();
  assert.ok(data.includes(key));
  assert.ok(!data.includes('private.pdf'));
  assert.ok(!data.includes(draft.notes));
  assert.equal((await api(req('/api/interview-ids?request=abc'), db)).status, 400);
});
test('loopback restrictions and owner checks', async () => {
  assert.ok(allowed(host, undefined, 'GET', 'none'));
  assert.ok(!allowed('wrong.example', undefined, 'GET', 'none'));
  assert.ok(!allowed(host, 'https://elsewhere.example', 'POST', 'cross-site'));
  assert.ok(!allowed(host, undefined, 'POST', 'same-origin'));
  const denied = await hosted(req(), {
    prepare() {
      throw Error('unexpected read');
    }
  }, 'wrong', 'owner');
  assert.equal(denied.status, 403);
});
test('optional tools default to withholding transcript text', async t => {
  const db = sqlite(':memory:');
  t.after(() => db.close());
  const row = demoJobs()[0];
  row.interviews[0].transcript = 'sample-secret';
  await db.write(row, 0);
  const body = {
    id: 1,
    method: 'tools/call',
    params: {
      name: 'get_job',
      arguments: {
        id: row.id
      }
    }
  };
  const result = await (await handleMcp(req('/mcp', 'POST', body), db)).text();
  assert.ok(result.includes('hasTranscript'));
  assert.ok(!result.includes('sample-secret'));
});
import { notificationTimer, savedJob, snapshot } from '../lib/response';
import { job } from '../lib/model';
test('untrusted snapshots, wrong-job replies and unsafe URLs are rejected', () => {
  const row = demoJobs()[0];
  const data = {
    rows: [row],
    reference: {
      legacy: [],
      roundup: []
    },
    demo: true
  };
  assert.equal(snapshot.parse(data).rows[0].id, row.id);
  assert.throws(() => snapshot.parse({
    ...data,
    rows: [{
      ...row,
      link: 'file:///test'
    }]
  }));
  assert.throws(() => job.parse({
    ...row,
    source: 'https://name:pass@example.org'
  }));
  assert.throws(() => savedJob(row, 'other'));
  assert.throws(() => savedJob({
    ...row,
    rev: 0
  }, row.id));
});
test('only the latest message expires and unmount cancels pending work', t => {
  t.mock.timers.enable({
    apis: ['setTimeout']
  });
  let calls = 0;
  const timer = notificationTimer(() => calls++);
  timer.restart();
  t.mock.timers.tick(3000);
  timer.restart();
  t.mock.timers.tick(501);
  assert.equal(calls, 0);
  t.mock.timers.tick(3000);
  assert.equal(calls, 1);
  timer.restart();
  timer.stop();
  t.mock.timers.tick(4000);
  assert.equal(calls, 1);
});
test('invalid writes, duplicate confirmation and stale edits preserve a good job', async t => {
  const db = sqlite(':memory:');
  t.after(() => db.close());
  const create = (record: unknown, confirm = false) => api(req('/api/desk', 'POST', {
    record,
    confirm
  }), db);
  const row = {
    ...demoJobs()[0],
    rev: 0
  };
  assert.equal((await create(row)).status, 200);
  const other = {
    ...row,
    id: 'TEST-2'
  };
  assert.equal((await create(other)).status, 409);
  assert.equal((await create(other, true)).status, 200);
  assert.equal((await create({
    ...row,
    rev: 1,
    interviews: [...row.interviews, ...row.interviews]
  }, true)).status, 409);
  assert.equal((await create({
    ...row,
    link: 'javascript:void(0)'
  }, true)).status, 400);
  assert.deepEqual((await db.list()).map(j => j.rev), [1, 1]);
});

import { webUrl } from '../lib/model';
test('typing a partial URL leaves the editor usable without a live link', () => {
  for (const value of ['', 'h', 'http:', 'not a URL', 'file:///sample', 'https://user@example.org']) {
    assert.equal(webUrl.safeParse(value).success, false);
  }
  assert.equal(webUrl.safeParse('https://example.org/posting').success, true);
});
