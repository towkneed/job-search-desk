import type { Job } from './model';
export type Kind = 'resume' | 'letter';
export const field = {
  resume: 'localResume',
  letter: 'localLetter'
} as const;
export const title = {
  resume: 'Résumé',
  letter: 'Cover letter'
};
const token = /^[0-9a-f]{32}$/;

export function makeLink(job: string, kind: Kind, action: 'choose' | 'open' | 'history', key: string) {
  if (!/^[a-zA-Z0-9_-]{1,80}$/.test(job) || !token.test(key) && !(action === 'history' && !key)) throw Error('Invalid local document reference');
  return 'jobdesk-notes://documents/' + [job, kind, action, key || '-'].join('/');
}

export function parseTicket(raw: unknown) {
  if (typeof raw !== 'string') return null;
  const match = /^IN3:([a-zA-Z0-9_-]{1,80}):(resume|letter):([0-9a-f]{32})(?::([0-9a-f]{32}))?$/.exec(raw.trim());
  if (!match) return null;
  return {
    job: match[1],
    kind: match[2] as Kind,
    key: match[3],
    nonce: match[4] || ''
  };
}

export function accepted(raw: unknown, job: string, pending: Partial<Record<Kind, string>>, manual = false) {
  const t = parseTicket(raw);
  if (!t || t.job !== job || (manual ? !!t.nonce : !t.nonce || t.nonce !== pending[t.kind])) return null;
  return t;
}
export type Ticket = NonNullable<ReturnType<typeof parseTicket>>;
export const requestSlot = (job: string, kind: Kind) => 'in3.pending.' + job + '.' + kind;
export const ttl = 20 * 60 * 1000;

export function pendingMatches(value: string | null, t: Ticket, previous: string, now = Date.now()) {
  if (!value || !t.nonce) return false;
  try {
    const p = JSON.parse(value);
    return p?.job === t.job && p.kind === t.kind && p.nonce === t.nonce && p.previous === previous && Number.isSafeInteger(p.at) && now >= p.at && now - p.at < ttl;
  } catch {
    return false;
  }
}

export function readFragment(hash: string) {
  if (!hash.startsWith('#link=') || hash.length > 512) return null;
  try {
    const t = parseTicket(decodeURIComponent(hash.slice(6)));
    return t?.nonce ? t : null;
  } catch {
    return null;
  }
}

// Only rebase local-file updates. Leave real edit conflicts to the existing
// optimistic concurrency check instead of overwriting someone else's work.

export function mergeLinkChange(base: Job, draft: Job, live: Job) {
  if (live.id !== base.id || live.rev <= base.rev) return null;
  const keys = ['localResume', 'localLetter'] as const;
  const changed = keys.filter(k => (base[k] || '') !== (live[k] || ''));
  if (!changed.length) return null;
  if (changed.some(k => draft[k] !== base[k] && draft[k] !== live[k])) return null;
  const next = {
    ...live
  };
  for (const k of Object.keys(base) as (keyof Job)[]) {
    if (['rev', 'history', 'localResume', 'localLetter'].includes(k)) continue;
    if (JSON.stringify(base[k]) !== JSON.stringify(live[k])) return null;
  }
  for (const k of Object.keys(draft) as (keyof Job)[]) {
    if (k === 'rev' || k === 'history' || changed.some(name => name === k)) continue;
    if (JSON.stringify(draft[k]) !== JSON.stringify(base[k])) Object.assign(next, {
      [k]: draft[k]
    });
  }
  return next;
}
