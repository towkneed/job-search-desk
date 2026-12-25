import { mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { demoJobs } from '../../examples/demo';
import { sqlite } from './sqlite';
import { server, host } from './http';
process.umask(0o077);
const demo = process.argv.includes('--demo');
const home = join(homedir(), '.local', 'share', 'job-search-desk');
if (!demo) mkdirSync(home, {
  recursive: true,
  mode: 0o700
});
const db = sqlite(demo ? ':memory:' : join(home, 'desk.sqlite'));
if (demo) for (const row of demoJobs()) await db.write(row, 0);
const app = server(join(import.meta.dirname, '../dist'), db, demo);
app.listen(4317, '127.0.0.1', () => console.log((demo ? 'Fictional demo' : 'Personal desk') + ' · http://' + host));
