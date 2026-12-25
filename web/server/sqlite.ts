import { DatabaseSync } from 'node:sqlite';
import { job, type Job } from '../lib/model';
import type { Records } from './records';

export function sqlite(path: string) {
  const db = new DatabaseSync(path);
  db.exec('CREATE TABLE IF NOT EXISTS records (id TEXT PRIMARY KEY, rev INTEGER NOT NULL, body TEXT NOT NULL)');
  const list = db.prepare('SELECT body FROM records ORDER BY rowid DESC');
  const insert = db.prepare('INSERT OR IGNORE INTO records VALUES (?,?,?)');
  const update = db.prepare('UPDATE records SET rev=?, body=? WHERE id=? AND rev=?');
  return {
    async list() {
      return list.all().map(r => job.parse(JSON.parse(String(r.body))));
    },
    async write(row: Job, previous: number) {
      const body = JSON.stringify(row);
      const result = previous ? update.run(row.rev, body, row.id, previous) : insert.run(row.id, row.rev, body);
      return result.changes === 1;
    },
    close() {
      db.close();
    }
  } satisfies Records & {
    close(): void;
  };
}
