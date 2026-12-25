import { z } from 'zod/v4';
import { field } from '../lib/local-files';
import { pickerResponse } from '../lib/interview-ids';
import { type Records, save } from './records';
const token = z.string().regex(/^[a-f0-9]{32}$/);
const link = z.object({
  job: z.string().regex(/^[A-Za-z0-9_-]{1,80}$/),
  kind: z.enum(['resume', 'letter']),
  key: token,
  previous: z.union([z.literal(''), token])
}).strict();

function json(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: {
      'Cache-Control': 'private, no-store'
    }
  });
}

export async function api(r: Request, db: Records, demo = false) {
  const url = new URL(r.url);
  try {
    if (r.method === 'GET' && url.pathname === '/api/interview-ids') {
      return pickerResponse(url.searchParams.get('request') ?? '', await db.list());
    }
    if (url.pathname !== '/api/desk') return json({
      error: 'No such endpoint.'
    }, 404);
    if (r.method === 'GET') return json({
      rows: await db.list(),
      reference: {
        legacy: [],
        roundup: []
      },
      demo
    });
    if (!['POST', 'PATCH'].includes(r.method)) return json({
      error: 'Unsupported method.'
    }, 405);
    if (r.headers.get('sec-fetch-site') === 'cross-site' || r.headers.get('content-type')?.split(';')[0] !== 'application/json') return json({
      error: 'Use the dashboard to save.'
    }, 403);
    const data = await r.json();
    if (r.method === 'POST') return json(await save(db, data.record, data.confirm === true));
    const patch = link.parse(data);
    const row = (await db.list()).find(x => x.id === patch.job);
    if (!row) return json({
      error: 'No matching job.'
    }, 404);
    const name = field[patch.kind];
    if (row[name] === patch.key) return json(row);
    if (row[name] !== patch.previous) throw Error('The linked version changed. Check the latest job.');
    return json(await save(db, {
      ...row,
      [name]: patch.key
    }, true));
  } catch (e) {
    if (e instanceof z.ZodError) return json({
      error: 'Check ' + e.issues[0].path.join(' ') + '. ' + e.issues[0].message
    }, 400);
    if (e instanceof SyntaxError) return json({
      error: 'Invalid JSON.'
    }, 400);
    return json({
      error: e instanceof Error ? e.message : 'Could not save.'
    }, 409);
  }
}
