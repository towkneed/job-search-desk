/** Exercise the actual tsx entry point in both modes without touching user data. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';

const origin = 'http://127.0.0.1:4317';

async function checkStartup(demo, home) {
  const args = ['--import', 'tsx', 'server/start.ts'];
  if (demo) args.push('--demo');
  const child = spawn(process.execPath, args, {
    cwd: new URL('../', import.meta.url),
    env: { ...process.env, HOME: home, USERPROFILE: home },
    stdio: ['ignore', 'pipe', 'inherit'],
    timeout: 20000
  });
  const exit = once(child, 'exit');
  const output = createInterface({ input: child.stdout });
  try {
    // An existing server on the test port must never satisfy this check.
    const [line] = await Promise.race([
      once(output, 'line'),
      exit.then(([code, signal]) => { throw Error('Desk exited before startup: ' + (signal ?? code)); })
    ]);
    assert.equal(line, (demo ? 'Fictional demo' : 'Personal desk') + ' · ' + origin);
    const response = await fetch(origin + '/api/desk', { signal: AbortSignal.timeout(5000) });
    assert.equal(response.status, 200);
    const data = await response.json();
    assert.equal(data.demo, demo);
    assert.equal(data.rows.length, demo ? 8 : 0);
    console.log(line, 'verified on', process.version);
  } finally {
    output.close();
    child.kill();
    await exit;
  }
}

const home = await mkdtemp(join(tmpdir(), 'desk-start-'));
try {
  await checkStartup(true, home);
  await checkStartup(false, home);
} finally {
  await rm(home, {recursive: true, force: true});
}
