import { savedJob } from '@/lib/response';
import { webUrl } from '@/lib/model';
import { z } from 'zod/v4';
import { ReturnedFile } from './return-link';
import { mergeLinkChange, type Ticket } from '@/lib/local-files';
import { LocalFiles } from './local-files';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Job, Meet, duplicate, interview, stages, today, review } from '@/lib/model';
import { X, Plus, ArrowUpRight, Star, Save } from 'lucide-react';
const transcriptFile = z.object({
  job_id: z.string().max(100).optional(),
  interview_id: z.string().max(100).optional(),
  text: z.string().optional(),
  segments: z.array(z.object({
    start: z.union([z.number(), z.string()]),
    speaker: z.string(),
    text: z.string()
  })).optional()
});

export function Editor({
  initial,
  rows,
  close,
  commit,
  start,
  ticket,
  linked,
  dismiss
}: {
  ticket: Ticket | null;
  linked: (j: Job) => void;
  dismiss: () => void;
  initial: Job;
  rows: Job[];
  close: () => void;
  commit: (j: Job) => void;
  start: string;
}) {
  const [draft, setDraft] = useState(initial),
    [tab, setTab] = useState(start === ':files' ? 'Contacts & files' : start ? 'Interviews' : 'Details'),
    [err, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const [base, baseline] = useState(() => rows.find(x => x.id === initial.id && x.rev === initial.rev) || initial);
  const [message, report] = useState('');
  const live = rows.find(x => x.id === initial.id);
  useEffect(() => {
    if (!live || live.rev <= base.rev) return;
    const next = mergeLinkChange(base, draft, live);
    const updates = [base.localResume !== live.localResume ? 'Résumé' : '', base.localLetter !== live.localLetter ? 'Cover letter' : ''].filter(Boolean);
    if (!next) {
      if (updates.length) report('This job changed in another window. Check your edits before reopening the latest version.');
      return;
    }
    baseline(live);
    setDraft(next);
    report(updates.join(' and ') + ' link updated on Job Desk.');
  }, [live, base, draft]);
  useEffect(() => {
    if (ticket) {
      setTab('Contacts & files');
      report('');
    }
  }, [ticket]);
  const changed = JSON.stringify(draft) !== JSON.stringify(base);
  const panel = useRef<HTMLDialogElement>(null);
  const dup = rows.filter(x => duplicate(x, draft));
  const patch = (p: Partial<Job>) => {
    if ('localResume' in p || 'localLetter' in p) {
      report('');
      if (ticket) dismiss();
    }
    setDraft(old => ({
      ...old,
      ...p
    }));
  };
  function exit() {
    if (!busy && (!changed || confirm('Discard unsaved changes?'))) close();
  }
  useLayoutEffect(() => {
    const dialog = panel.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  async function save() {
    if (!changed && draft.rev) {
      close();
      return;
    }
    if (dup.length && !confirm('Save as distinct from ' + dup.map(x => x.id).join(', ') + '?')) return;
    setBusy(true);
    setError('');
    try {
      const r = await fetch('/api/desk', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            record: draft,
            confirm: !!dup.length
          })
        }),
        d = (await r.json()) as Job & {
          error: string;
        };
      if (!r.ok) throw Error(d.error);
      commit(savedJob(d, draft.id));
    } catch (e) {
      setError(String(e));
      setBusy(false);
    }
  }
  const input = (k: keyof Job, name: string, t = 'text') => <label key={k} className={t === 'area' ? 'span' : ''}>
    {name}
    {t === 'area' ? <textarea rows={5} value={String(draft[k])} onChange={e => patch({
      [k]: e.target.value
    })} /> : <input type={t} value={String(draft[k])} onChange={e => patch({
      [k]: e.target.value
    })} />}
  </label>;
  const edit = (m: Meet, p: Partial<Meet>) => setDraft(old => ({
    ...old,
    interviews: old.interviews.map(x => m.id === x.id ? {
      ...x,
      ...p
    } : x)
  }));
  const field = (m: Meet, k: keyof Meet, label: string, t = 'area') => <label className={t === 'area' ? 'span' : ''}>
    {label}
    {t === 'area' ? <textarea rows={k === 'transcript' ? 8 : 3} value={m[k]} onChange={e => edit(m, {
      [k]: e.target.value
    })} /> : <input type={t} value={m[k]} onChange={e => edit(m, {
      [k]: e.target.value
    })} />}
  </label>;
  async function load(m: Meet, file?: File) {
    if (!file) return;
    try {
      if (file.size > 1200000 || !/\.(json|txt|md|vtt)$/i.test(file.name)) throw Error('Choose a text transcript under 1.2 MB.');
      let s = await file.text();
      if (file.name.toLowerCase().endsWith('.json')) {
        const d = transcriptFile.parse(JSON.parse(s));
        if (d.job_id && d.job_id !== draft.id && !confirm('Transcript is for ' + d.job_id + '. Attach to ' + draft.id + '?')) return;
        if (d.interview_id && d.interview_id !== m.id && !confirm('Interview IDs differ. Attach here?')) return;
        s = d.text || d.segments?.map(x => [x.start, x.speaker, x.text].join(' ')).join('\n') || '';
      }
      if (typeof s !== 'string' || !s.trim() || s.length > 300000 || s.includes('\0')) throw Error('Choose readable text up to 300,000 characters.');
      if (!m.transcript || confirm('Replace existing transcript in this draft?')) edit(m, {
        transcript: s
      });
      setError('');
    } catch (e) {
      setError(String(e));
    }
  }
  return <dialog ref={panel} onCancel={e => {
    e.preventDefault();
    exit();
  }} aria-label="Opportunity editor">
    <div className="row">
      <small>{draft.rev ? draft.id + ' · VERSION ' + draft.rev : 'NEW OPPORTUNITY'}</small>
      <button onClick={exit} aria-label="Close"><X /></button>
    </div>
    <h2>{draft.company || 'Add opportunity'}</h2>
    <nav className="tabs">{['Details', 'Contacts & files', 'Interviews', 'History'].map(s => <button key={s} className={tab === s ? 'sel' : ''} onClick={() => setTab(s)}>{s}</button>)}</nav>
    {ticket && <ReturnedFile key={ticket.nonce + ticket.key} ticket={ticket} job={live || base} onSaved={linked} onCancel={dismiss} />}
    {message && !ticket && <div className="linkResult" role="status">{message}</div>}
    <section className="scroll" key={tab}>
      {dup.length > 0 && <p className="warn">Check for duplicate representation with {dup.map(x => x.company + ' ' + x.id).join(', ')}</p>}
      {tab === 'Details' && <>
        <div className="row">
          <button className={draft.priority ? 'sel' : 'outline'} onClick={() => patch({
            priority: !draft.priority
          })}><Star fill={draft.priority ? 'currentColor' : 'none'} />Priority</button>
          {webUrl.safeParse(draft.link).success && <a href={draft.link} target="_blank" rel="noreferrer">Posting </a>}
          {webUrl.safeParse(draft.source).success && <a href={draft.source} target="_blank" rel="noreferrer">Source </a>}
        </div>
        <div className="form">
          {input('company', 'Company or agency *')}
          {input('role', 'Role *')}
          <label>Stage<select value={draft.stage} onChange={e => patch({
              stage: e.target.value as Job['stage']
            })}>{stages.map(s => <option key={s}>{s}</option>)}</select></label>
          {input('req', 'Requisition')}
          {input('client', 'End client')}
          {input('location', 'Location / remote')}
          {input('pay', 'Compensation')}
          {input('applied', 'Applied on', 'date')}
          {input('next', 'Next action')}
          {input('follow', 'Follow up', 'date')}
          {input('deadline', 'Deadline', 'date')}
          {input('closeReason', 'Hold or closure reason')}
          {input('link', 'Posting URL', 'url')}
          {input('source', 'Source or email URL', 'url')}
          {input('notes', 'Notes', 'area')}
        </div>
      </>}
      {tab === 'Contacts & files' && <div className="form">
        {input('contact', 'Recruiter or contact')}
        {input('email', 'Email')}
        {input('phone', 'Phone')}
        {input('rtr', 'Right to represent / authorization')}
        <LocalFiles job={draft} patch={patch} />
        {input('resume', 'Résumé label (optional, stored on desk)')}
        {input('document', 'External document URL (optional)', 'url')}
        {webUrl.safeParse(draft.document).success && <a target="_blank" rel="noreferrer" href={draft.document}>Open document</a>}
      </div>}
      {tab === 'Interviews' && <>
        <button className="outline" onClick={() => patch({
          interviews: [interview.parse({
            id: crypto.randomUUID(),
            date: today(),
            contact: draft.contact
          }), ...draft.interviews]
        })}><Plus /> Add interview</button>
        {!draft.interviews.length && <p>Schedule a conversation or log a completed interview to start a debrief.</p>}
        {draft.interviews.map((m, index) => <details key={m.id} open={m.id === start || !index && (!start || !initial.interviews.some(i => i.id === m.id))}>
          <summary>{m.date} · {m.label || 'Interview'} · {review(m)}</summary>
          <small>Interview ID · {m.id}</small>
          <div className="form">
            {field(m, 'date', 'Date', 'date')}
            {field(m, 'time', 'Local time', 'time')}
            {field(m, 'label', 'Round / type', 'text')}
            {field(m, 'contact', 'Interviewer', 'text')}
            <label>Status<select value={m.status} onChange={e => edit(m, {
                status: e.target.value as Meet['status']
              })}>{['Scheduled', 'Completed', 'Canceled'].map(s => <option key={s}>{s}</option>)}</select></label>
            {field(m, 'notes', 'Your observations and questions')}
            {field(m, 'feedback', 'What the interviewer actually said')}
            <div className="span">
              <h3>Optional transcript</h3>
              <p>Import only with permission. Review and redact here. Saving sends the text to your desk database. Clear this field to remove the text from the record.</p>
              <input aria-label="Import transcript" type="file" accept=".json,.txt,.md,.vtt" onChange={e => load(m, e.target.files?.[0])} />
            </div>
            {field(m, 'transcript', 'Transcript or selected excerpts')}
            <h3 className="span">Lessons learned</h3>
            {field(m, 'strength', 'What worked?')}
            {field(m, 'improve', 'What would you change?')}
            {field(m, 'topic', 'Topic for trend tracking', 'text')}
            {field(m, 'lesson', 'Interpretation or lesson')}
            {field(m, 'practice', 'Practice before the next interview')}
          </div>
        </details>)}
      </>}
      {tab === 'History' && draft.history.map((h, i) => <p key={i}>{h.at.slice(0, 10)} · {h.event}</p>)}
    </section>
    {err && <div className="warn" role="alert">{err}</div>}
    <footer className="row">
      <button onClick={exit}>{changed ? 'Cancel' : 'Close job'}</button>
      <button disabled={busy || !changed && !!draft.rev} className="primary" onClick={save}>
        <Save />
        {busy ? 'Saving…' : 'Save changes'}
      </button>
    </footer>
  </dialog>;
}
