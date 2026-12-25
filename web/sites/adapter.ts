// Optional hosted adapter. Supply only the trusted platform identity and a private DB binding.
import type { Records } from '../server/records';
import { job } from '../lib/model';
import { api } from '../server/api';
interface Statement {
  bind(...values: (string | number)[]): Statement;
  all(): Promise<{
    results: {
      body: string;
    }[];
  }>;
  run(): Promise<{
    meta: {
      changes: number;
    };
  }>;
}
export interface D1 {
  prepare(sql: string): Statement;
}

export function scoped(db: D1, owner: string): Records {
  if (!owner.trim()) throw Error('Sign in required.');
  return {
    async list() {
      const result = await db.prepare('SELECT body FROM records WHERE owner=? ORDER BY rowid DESC').bind(owner).all();
      return result.results.map(r => job.parse(JSON.parse(r.body)));
    },
    async write(row, revision) {
      const data = JSON.stringify(row);
      const result = revision ? await db.prepare('UPDATE records SET body=?,rev=? WHERE owner=? AND id=? AND rev=?').bind(data, row.rev, owner, row.id, revision).run() : await db.prepare('INSERT OR IGNORE INTO records(owner,id,rev,body) VALUES(?,?,?,?)').bind(owner, row.id, row.rev, data).run();
      return result.meta.changes === 1;
    }
  };
}

export function hosted(request: Request, db: D1, verifiedUser: string, ownerId: string) {
  if (!ownerId || !verifiedUser || verifiedUser !== ownerId) return new Response('Forbidden', {
    status: 403
  });
  return api(request, scoped(db, verifiedUser));
}
