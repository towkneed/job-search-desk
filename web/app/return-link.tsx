import { useEffect, useRef, useState } from 'react';
import { Check, FileText } from 'lucide-react';
import { savedJob } from '@/lib/response';
import type { Job } from '@/lib/model';
import { field, parseTicket, pendingMatches, readFragment, requestSlot, title, ttl, type Ticket } from '@/lib/local-files';

export function rememberPick(job: Job, kind: Ticket['kind'], nonce: string) {
  try {
    const item = {
      job: job.id,
      kind,
      nonce,
      previous: job[field[kind]] || '',
      at: Date.now()
    };
    localStorage.setItem(requestSlot(job.id, kind), JSON.stringify(item));
    localStorage.setItem('in3.last', JSON.stringify(item));
  } catch {/* A profile without web storage can still review and save explicitly. */}
}

export function forgetPick(job: string, kind: Ticket['kind'], nonce?: string) {
  try {
    const slot = requestSlot(job, kind);
    if (!nonce || JSON.parse(localStorage.getItem(slot) || 'null')?.nonce === nonce) localStorage.removeItem(slot);
    const last = JSON.parse(localStorage.getItem('in3.last') || 'null');
    if (last?.job === job && last.kind === kind && (!nonce || nonce === last.nonce)) localStorage.removeItem('in3.last');
  } catch {/* Storage may be disabled. */}
}

function matches(t: Ticket, previous: string) {
  try {
    return pendingMatches(localStorage.getItem(requestSlot(t.job, t.kind)), t, previous);
  } catch {
    return false;
  }
}

function clearHash() {
  if (location.hash.startsWith('#link=')) history.replaceState(history.state, '', location.pathname + location.search);
}

export function useReturnLink(rows: Job[], ready: boolean, editing: string | undefined, open: (j: Job) => void) {
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [notice, setNotice] = useState('');
  const [resume, setResume] = useState('');
  const shown = useRef<Ticket | null>(null);
  useEffect(() => {
    function receive() {
      if (location.hash.startsWith('#link=')) {
        const parsed = readFragment(location.hash);
        setTicket(parsed);
        setNotice(parsed ? '' : 'Invalid Interview Notes link. Use Copy link code from the desktop app.');
        setResume('');
        if (!parsed) clearHash();
        return;
      }
      // A restored app window can have no URL fragment. Offer the exact job again.
      try {
        const p = JSON.parse(localStorage.getItem('in3.last') || 'null');
        if (p && typeof p.job === 'string' && /^[A-Za-z0-9_-]{1,80}$/.test(p.job) && ['resume', 'letter'].includes(p.kind) && typeof p.nonce === 'string' && /^[a-f0-9]{32}$/.test(p.nonce) && Date.now() - p.at < ttl && matches(p, p.previous)) setResume(p.job);else if (p) localStorage.removeItem('in3.last');
      } catch {/* Storage is optional. Manual recovery remains available. */}
    }
    receive();
    window.addEventListener('hashchange', receive);
    return () => window.removeEventListener('hashchange', receive);
  }, []);
  useEffect(() => {
    if (!ticket || !ready || shown.current === ticket) return;
    const target = rows.find(j => j.id === ticket.job);
    if (!target) {
      setNotice('No matching opportunity for ' + ticket.job + '. Nothing was linked.');
      return;
    }
    if (editing && editing !== target.id) return;
    shown.current = ticket;
    setNotice('');
    open(target);
  }, [ticket, ready, rows, editing, open]);
  function dismiss() {
    if (ticket?.nonce) forgetPick(ticket.job, ticket.kind, ticket.nonce);
    if (resume) try {
      localStorage.removeItem('in3.last');
    } catch {/* Storage is optional. Manual recovery remains available. */}
    clearHash();
    setTicket(null);
    setNotice('');
    setResume('');
    shown.current = null;
  }
  const last = rows.find(row => row.id === resume);
  useEffect(() => {
    function clear(e: StorageEvent) {
      if (e.key?.startsWith('in3.pending.' + resume + '.') && !e.newValue) setResume('');
    }
    window.addEventListener('storage', clear);
    return () => window.removeEventListener('storage', clear);
  }, [resume]);
  const banner = notice ? <div role="alert" className="warn">
    {notice}
    <button onClick={dismiss}>Dismiss</button>
  </div> : last && !editing ? <div className="relay">Waiting for a local file for {last.company} · {last.id}
  <button onClick={() => {
      setResume('');
      open(last);
    }}>Return to job</button><button onClick={dismiss}>Dismiss</button></div> : null;
  function recover(t: Ticket) {
    setResume('');
    setNotice('');
    setTicket(t);
  }
  return {
    ticket,
    banner,
    dismiss,
    recover
  };
}

export function RecoverLink({
  rows,
  recover
}: {
  rows: Job[];
  recover: (t: Ticket) => void;
}) {
  const [value, change] = useState('');
  const [error, warn] = useState('');
  function review() {
    const t = parseTicket(value);
    if (!t || t.nonce) {
      warn('Use Copy link code in Interview Notes. Paste only the code beginning with IN3.');
      return;
    }
    if (!rows.some(row => row.id === t.job)) {
      warn('No matching job. Sync IDs in Interview Notes and check your Job Desk account.');
      return;
    }
    change('');
    warn('');
    recover(t);
  }
  return <details className="box">
    <summary>Link a file from Interview Notes</summary>
    <p>Choose a saved copy in Interview Notes and select Copy link code. Paste the code here to find the job and review the version before saving.</p>
    <div className="codeRow">
      <input aria-label="Interview Notes link code" maxLength={150} autoComplete="off" spellCheck={false} placeholder="IN3:…" value={value} onChange={e => {
        change(e.target.value);
        warn('');
      }} />
      <button className="outline" disabled={!value} onClick={review}>Find job</button>
    </div>
    {error && <p role="alert">{error}</p>}
  </details>;
}

export function ReturnedFile({
  ticket,
  job,
  onSaved,
  onCancel
}: {
  ticket: Ticket;
  job: Job;
  onSaved: (row: Job) => void;
  onCancel: () => void;
}) {
  const name = field[ticket.kind];
  const previous = job[name] || '';
  const [state, set] = useState<'review' | 'saving' | 'saved' | 'failed'>(previous === ticket.key ? 'saved' : 'review');
  const [problem, error] = useState('');
  const started = useRef(false);
  const label = title[ticket.kind] + ' · ' + ticket.key.slice(0, 8);
  async function submit() {
    if (ticket.job !== job.id || state === 'saving') return;
    set('saving');
    try {
      const {
        job: id,
        kind,
        key
      } = ticket;
      const r = await fetch('/api/desk', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          job: id,
          kind,
          key,
          previous
        })
      });
      if (!r.headers.get('content-type')?.includes('application/json')) throw Error('Sign in again, then reload this tab to finish linking.');
      const row = (await r.json()) as Job & {
        error?: string;
      };
      if (!r.ok || row.id !== id || row[name] !== key) throw Error(row.error || 'Could not confirm that the version was saved.');
      const verified = savedJob(row, id);
      forgetPick(id, kind, ticket.nonce);
      clearHash();
      set('saved');
      onSaved(verified);
    } catch (e) {
      set('failed');
      error(e instanceof Error ? e.message : 'Could not save. Retry the link.');
    }
  }
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (previous === ticket.key) {
      forgetPick(ticket.job, ticket.kind, ticket.nonce);
      clearHash();
      return;
    }
    if (matches(ticket, previous)) void submit();
  }, []);
  if (state === 'saved') return previous === ticket.key ? <div className="linkResult" role="status"><Check /> {label} saved to {job.id}.</div> : null;
  return <div className="linkReview" role="status">
    <strong><FileText /> {label} · {job.id}</strong>
    {state === 'saving' ? 'Saving link…' : <>
      <p>{state === 'failed' ? problem : 'Confirm this version from Interview Notes for ' + job.company + ' · ' + job.role + '.' + (previous ? ' It will replace the link to ' + previous.slice(0, 8) + '.' : '')}</p>
      <div className="docButtons">
        <button className="primary" onClick={submit}>{state === 'failed' ? 'Retry link' : 'Save link'}</button>
        <button onClick={onCancel}>Dismiss</button>
      </div>
    </>}
  </div>;
}
