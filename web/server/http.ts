import { createServer } from 'node:http';
import { readFileSync, readdirSync } from 'node:fs';
import { extname, join } from 'node:path';
import type { Records } from './records';
import { api } from './api';
export const host = '127.0.0.1:4317';
const types: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.webmanifest': 'application/manifest+json'
};

export function allowed(authority: string | undefined, origin: string | undefined, method: string, site: string | undefined) {
  if (authority !== host || origin && origin !== 'http://' + host) return false;
  if (site && site !== 'none' && site !== 'same-origin') return false;
  return method === 'GET' || origin === 'http://' + host;
}

export function server(dir: string, records: Records, demo: boolean) {
  // Serve only the build output. No dynamic mapping to arbitrary local paths.
  const assets = new Map<string, Buffer>();
  for (const name of readdirSync(dir, {
    recursive: true,
    encoding: 'utf8'
  })) {
    if (Object.hasOwn(types, extname(name))) assets.set('/' + name.replaceAll('\\', '/'), readFileSync(join(dir, name)));
  }
  if (!assets.has('/index.html')) throw Error('Run npm run build first.');
  return createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'");
    res.setHeader('Referrer-Policy', 'no-referrer');
    const method = req.method ?? 'GET';
    if (!allowed(req.headers.host, req.headers.origin, method, String(req.headers['sec-fetch-site'] || ''))) {
      res.writeHead(403).end('Open Job Desk directly at http://' + host);
      return;
    }
    try {
      const url = new URL(req.url ?? '/', 'http://' + host);
      const path = url.pathname === '/' ? '/index.html' : url.pathname;
      if (path.startsWith('/api/')) {
        const parts: Buffer[] = [];
        let bytes = 0;
        for await (const b of req) {
          bytes += b.length;
          if (bytes > 2000000) {
            res.writeHead(413).end();
            return;
          }
          parts.push(b);
        }
        const input = new Request(url, {
          method,
          headers: {
            'content-type': req.headers['content-type'] || ''
          },
          body: parts.length ? Buffer.concat(parts).toString('utf8') : undefined
        });
        const result = await api(input, records, demo);
        res.writeHead(result.status, Object.fromEntries(result.headers)).end(Buffer.from(await result.arrayBuffer()));
      } else if (method === 'GET' && assets.has(path)) {
        res.writeHead(200, {
          'Content-Type': types[extname(path)]
        }).end(assets.get(path));
      } else res.writeHead(404).end();
    } catch {
      res.writeHead(500).end('Could not complete request.');
    }
  });
}
