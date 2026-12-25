'use client';

import { useEffect, useState, useRef } from 'react';
import { LayoutDashboard, BriefcaseBusiness, Columns3, Users, CalendarDays, BookOpen, Files, Inbox, ChartNoAxesCombined, Settings2, Plus, Search, ChevronRight, ArrowRight, ArrowUpRight, Copy, Send, Clock3, Star, Menu, RefreshCw, MessagesSquare, ShieldCheck, ChevronDown } from 'lucide-react';
import { Job, Meet, stages, today, blank, review, due } from '@/lib/model';
import { snapshot, notificationTimer } from '@/lib/response';
import { useInstall } from './install';
import { useReturnLink, RecoverLink } from './return-link';
import { Editor } from './editor';
const nav = ['Overview', 'Opportunities', 'Pipeline', 'Recruiters', 'Interviews', 'Lessons learned', 'Documents', 'Job roundups', 'Insights', 'Data & backups'];
const icons = [LayoutDashboard, BriefcaseBusiness, Columns3, Users, CalendarDays, BookOpen, Files, Inbox, ChartNoAxesCombined, Settings2];
const fmt = (s: string) => s ? new Date(s + 'T12:00:00').toLocaleDateString('en-US', {
  month: 'short',
  day: 'numeric'
}) : '';
const dates = (j: Job) => [j.follow, j.deadline].filter(Boolean).sort()[0] || '';
const pending = (j: Job) => !['Closed', 'On hold'].includes(j.stage);

function download(t: string, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([t], {
    type: 'text/plain'
  }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function Mark({
  j
}: {
  j: Job;
}) {
  return <b className={'mark c' + j.company.charCodeAt(0) % 5}>{j.company.split(' ').map(s => s[0]).join('').slice(0, 2).toUpperCase()}</b>;
}

function tag(j: Job) {
  return <small className={'tag s' + stages.indexOf(j.stage)}>{j.stage}</small>;
}
export default function Desk() {
  const installCard = useInstall();
  const [rows, setRows] = useState<Job[]>([]),
    [page, setPage] = useState(0),
    [search, setSearch] = useState(''),
    [filter, setFilter] = useState('All'),
    [sort, setSort] = useState('Priority'),
    [menu, setMenu] = useState(false),
    [edit, setEditor] = useState<{
      j: Job;
      start: string;
    } | null>(null),
    [error, setError] = useState(''),
    [ready, setReady] = useState(false),
    [toast, setToast] = useState(''),
    [brief, setBrief] = useState('');
  const [demo, setDemo] = useState(false);
  const [ref, setReference] = useState<{
    roundup: {
      date: string;
      url: string;
      note: string;
    }[];
    legacy: string[];
  }>({
    roundup: [],
    legacy: []
  });
  const seq = useRef(0);
  const [expiry] = useState(() => notificationTimer(() => setToast('')));
  const notify = (t: string) => {
    setToast(t);
    expiry.restart();
  };
  async function refresh() {
    const n = ++seq.current;
    try {
      const r = await fetch('/api/desk', {
          cache: 'no-store'
        }),
        d = (await r.json()) as {
          rows: Job[];
          reference: typeof ref;
          demo?: boolean;
          error: string;
        };
      if (n !== seq.current) return;
      if (!r.ok) throw Error(d.error);
      const data = snapshot.parse(d);
      setRows(data.rows);
      setReference(data.reference);
      setDemo(data.demo);
      setReady(true);
      setError('');
    } catch (e) {
      if (n === seq.current) setError(String(e));
    }
  }
  useEffect(() => {
    refresh();
    const timer = setInterval(() => {
      if (!document.hidden) refresh();
    }, 30000);
    window.addEventListener('focus', refresh);
    const changed = (e: StorageEvent) => {
      if (e.key?.startsWith('in3.pending.') && !e.newValue) refresh();
    };
    window.addEventListener('storage', changed);
    return () => {
      expiry.stop();
      seq.current++;
      clearInterval(timer);
      window.removeEventListener('focus', refresh);
      window.removeEventListener('storage', changed);
    };
  }, []);
  const menuToggle = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!menu) return;
    document.querySelector<HTMLButtonElement>('aside .sel')?.focus();
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setMenu(false);
        menuToggle.current?.focus();
      }
    }
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [menu]);
  const open = (j: Job, start = '') => setEditor({
    j,
    start
  });
  const go = (n: number, f = 'All') => {
    setPage(n);
    setSearch('');
    setFilter(f);
    setMenu(false);
    window.scrollTo(0, 0);
  };
  const relay = useReturnLink(rows, ready, edit?.j.id, j => {
    go(6);
    if (!edit) open(j, ':files');
  });
  function linked(j: Job) {
    seq.current++;
    setRows(all => all.map(row => row.id === j.id && row.rev <= j.rev ? j : row));
  }
  const active = rows.filter(pending),
    applied = active.filter(j => ['Applied', 'Submitted'].includes(j.stage)),
    queue = active.filter(j => j.priority || dates(j) && dates(j) <= today()).sort((a, b) => (dates(a) || '9999').localeCompare(dates(b) || '9999'));
  const meets = rows.flatMap(j => j.interviews.map(m => ({
      j,
      m
    }))).sort((a, b) => b.m.date.localeCompare(a.m.date)),
    feedback = meets.filter(x => due(x.m) && review(x.m) !== 'Reviewed'),
    lessons = meets.filter(x => review(x.m) === 'Reviewed');
  const agenda = meets.filter(x => x.m.status === 'Scheduled' && x.m.date >= today()).reverse();
  const matches = (s: string) => s.toLowerCase().includes(search.trim().toLowerCase());
  const found = rows.filter(j => matches([j.company, j.role, j.client, j.id, j.req, j.location, j.contact, j.notes, j.next, j.email, j.pay, j.stage, j.resume, j.localResume, j.localLetter].join(' ')));
  const shown = found.filter(j => filter === 'All' || filter === j.stage || filter === 'Priority' && queue.includes(j) || filter === 'Awaiting decision' && applied.includes(j) || filter === 'Open' && pending(j)).sort((a, b) => sort === 'Company' ? a.company.localeCompare(b.company) : sort === 'Stage' ? a.stage.localeCompare(b.stage) : sort === 'Recent' ? b.history[0].at.localeCompare(a.history[0].at) : sort === 'Next date' ? (dates(a) || '9999').localeCompare(dates(b) || '9999') : Number(b.priority) - Number(a.priority));
  const stats = [['Leads', active.filter(j => j.stage === 'Lead').length, Search, 1, 'Lead'], ['Applications', applied.length, Send, 1, 'Awaiting decision'], ['Interview stage', active.filter(j => j.stage === 'Interview').length, MessagesSquare, 1, 'Interview'], ['Priority actions', queue.length, Star, 1, 'Priority']] as const;
  const list = (items: Job[], kind = 0) => <div className="joblist">
    {items.map(j => <button key={j.id} className="job" onClick={() => open(j, kind === 6 ? ":files" : "")}>
      <Mark j={j} />
      <div className="fill">
        <strong>{kind === 3 ? j.contact : kind === 6 ? j.localResume ? 'Résumé · ' + j.localResume.slice(0, 8) + (j.localLetter ? ' + cover letter' : '') : j.localLetter ? 'Cover letter · ' + j.localLetter.slice(0, 8) : j.resume || 'Linked document' : j.company}</strong>
        <span>
          {kind === 3 || kind === 6 ? j.company + ' · ' : ''}
          {j.role}
        </span>
        {(j.next || j.closeReason || kind === 3) && <p>{kind === 3 ? j.rtr || j.email || j.next : pending(j) ? j.next : j.closeReason || j.next}</p>}
      </div>
      <div className="end">
        {tag(j)}
        <span>{pending(j) && dates(j) ? (dates(j) === j.deadline ? 'Due ' : '') + fmt(dates(j)) : j.req && '#' + j.req}</span>
      </div>
      <> </>
    </button>)}
    {!items.length && <p className="pad">No matching records.</p>}
  </div>;
  const distribution = <article className="pad">
    <div className="row">
      <h3>Pipeline snapshot</h3>
      <button aria-label="View pipeline" onClick={() => go(2)}>View</button>
    </div>
    <div className="bar">{stages.map((s, i) => <i key={s} className={'s' + i} style={{
        flex: rows.filter(j => j.stage === s).length
      }} />)}</div>
    {stages.map((s, i) => {
      const n = rows.filter(j => j.stage === s).length;
      return n > 0 && <button className="legend" key={s} onClick={() => go(1, s)}>
      <i className={'s' + i} />
      {s}
      <b>{n}</b>
    </button>;
    })}
  </article>;
  const debrief = (arr: {
    j: Job;
    m: Meet;
  }[]) => arr.length ? arr.map(({
    j,
    m
  }) => <details key={j.id + m.id} className="box">
    <summary>{j.company} · {fmt(m.date)} · {review(m)}</summary>
    <p>
      {m.label}
      {m.time}
      {m.contact}
    </p>
    {[m.notes, m.feedback, m.strength, m.improve, m.lesson, m.practice].map((v, i) => v && <p key={i}>
      <strong>{['Observation', 'Feedback', 'Strength', 'Improve', 'Lesson', 'Practice'][i]}</strong>
      {v}
    </p>)}
    <button className="outline" onClick={() => open(j, m.id)}>Open interview </button>
  </details>) : <p>Nothing here yet.</p>;
  const topics = Array.from(new Set(lessons.map(x => x.m.topic.trim().toLowerCase()).filter(Boolean)));
  async function copy() {
    const t = ['Job Search Desk · ' + today(), 'Priority actions', ...queue.map(j => [j.id, j.company, j.stage, dates(j), j.next].join(' · ')), 'Debriefs', ...feedback.map(x => x.j.company + ' · ' + review(x.m))].join('\n');
    try {
      await navigator.clipboard.writeText(t);
      notify('Brief copied');
    } catch {
      setBrief(t);
      go(9);
    }
  }
  const now = new Date(),
    hour = Number(now.toLocaleTimeString('en-GB', {
      hour: '2-digit',
      hourCycle: 'h23'
    }));
  return <div className="shell">
    {menu && <button className="shade" aria-label="Close menu" onClick={() => setMenu(false)} />}
    <aside className={menu ? 'show' : ''}>
      <div className="brand"><img src="/favicon.svg" width="37" height="37" alt="" />Job Desk</div>
      {nav.map((s, i) => {
        const Icon = icons[i];
        return <div key={i}>
        {[0, 4, 8].includes(i) && <small className="group">{i === 0 ? 'Workspace' : i === 4 ? 'Resources' : 'Manage'}</small>}
        <button className={page === i ? 'sel' : ''} aria-current={page === i ? 'page' : undefined} onClick={() => go(i)}>
          <Icon />
          {s}
          {i === 5 && feedback.length > 0 && <em>{feedback.length}</em>}
        </button>
      </div>;
      })}
      <div className="profile">
        <b>JD</b>
        <div>
          <strong>{demo ? "Demo desk" : "My desk"}</strong>
          <small>
            <ShieldCheck />
            {demo ? "Fictional data" : "Personal workspace"}
          </small>
        </div>
      </div>
    </aside>
    <main>
      <header>
        <button ref={menuToggle} aria-expanded={menu} className="burger" onClick={() => setMenu(true)} aria-label="Menu"><Menu /></button>
        <span className="crumb">Job search <ChevronRight /> <strong>{nav[page]}</strong></span>
        <div className="search">
          <Search />
          <input aria-label="Search opportunities" placeholder="Search opportunities…" value={search} onChange={e => {
            setSearch(e.target.value);
            setFilter('All');
            if (![1, 3, 6, 7].includes(page)) setPage(1);
          }} />
        </div>
        <button className="primary" disabled={!ready} onClick={() => open({
          ...blank(),
          company: '',
          role: ''
        })}><Plus />Add job</button>
      </header>
      <div className="content">
        {error && <div className="warn" role="alert">
          {error}
          <button onClick={refresh}><RefreshCw /> Retry</button>
        </div>}
        {!ready && !error && <p>Opening your desk…</p>}
        {relay.banner}
        {ready && <>
          <div className="row heading">
            <div>
              <h1>{page ? nav[page] : 'Good ' + (hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening') + '!'}</h1>
              <p>{page === 0 ? now.toLocaleDateString('en-US', {
                  dateStyle: 'full'
                }) : ['', shown.length + ' matching records', 'Choose a stage on any card to move it.', 'Contact details and representation checks', 'Dates and times use your local clock', 'Keep observations separate from interpretations.', 'Open a record to manage local copies in Interview Notes.', 'Saved sources and job leads', 'Counts reflect tracked records only.', 'Export a private copy or take a summary to a project chat.'][page]}</p>
            </div>
            <button className="outline" onClick={copy}><Copy />Copy brief</button>
          </div>
          {(page === 0 || page === 8) && <div className="stats">{stats.map(([s, n, I, p, f], i) => <button className="stat" key={s} onClick={() => go(p, f)}>
              <b className={'c' + i}><I /></b>
              <div>
                <span>{s}</span>
                <strong>{n}</strong>
              </div>
            </button>)}</div>}
          {page === 0 && <div className="columns">
            <div>
              <article>
                <div className="row pad">
                  <h2>Priority queue</h2>
                  <button className="link" onClick={() => go(1, 'Priority')}>View all </button>
                </div>
                {queue.length ? list(queue.slice(0, 6)) : <p className="pad">Star an opportunity or set a follow-up date to see it here.</p>}
              </article>
              <article className="pad">
                <div className="row">
                  <h3>Upcoming interviews</h3>
                  <button className="link" onClick={() => go(4)}>Interviews </button>
                </div>
                {debrief(agenda)}
              </article>
            </div>
            <div>
              <article className="hero">
                <h3>Lessons learned</h3>
                <strong>{feedback.length} pending {feedback.length === 1 ? 'review' : 'reviews'}</strong>
                <p>{feedback.length ? 'Capture feedback while it’s fresh.' : 'Review your notes before the next interview.'}</p>
                <button className="primary" onClick={() => go(5)}>Review interviews </button>
              </article>
              {distribution}
              {ref.roundup.length > 0 && <article className="pad">
                <h3>Latest roundup</h3>
                <p>{fmt(ref.roundup[0].date)} · {ref.roundup[0].note}</p>
                <button className="link" onClick={() => go(7)}>All roundups </button>
              </article>}
            </div>
          </div>}
          {page === 1 && <>
            <article>
              <div className="row pad">
                <select aria-label="Stage filter" value={filter} onChange={e => setFilter(e.target.value)}>{['All', 'Priority', 'Open', 'Awaiting decision', ...stages].map(s => <option key={s}>{s}</option>)}</select>
                <select aria-label="Sort" value={sort} onChange={e => setSort(e.target.value)}>{['Priority', 'Company', 'Stage', 'Next date', 'Recent'].map(s => <option key={s} value={s}>Sort · {s}</option>)}</select>
              </div>
              {list(shown)}
            </article>
            {ref.legacy.length > 0 && <details className="box">
              <summary>Historical title index · separate from live records</summary>
              {ref.legacy.filter(matches).map(x => <p key={x}>{x}</p>)}
            </details>}
          </>}
          {page === 2 && <div className="board">{stages.map((s, i) => <section key={s}>
              <h3><i className={'s' + i} />{s} · {rows.filter(j => j.stage === s).length}</h3>
              {rows.filter(j => j.stage === s).map(j => <article key={j.id} className="pad">
                <button onClick={() => open(j)}><div>
                    <strong>{j.company}</strong>
                    <p>{j.role}</p>
                  </div></button>
                <select aria-label={'Move ' + j.company} value={s} onChange={e => open({
                  ...j,
                  stage: e.target.value as Job['stage']
                })}>{stages.map(t => <option key={t}>{t}</option>)}</select>
              </article>)}
            </section>)}</div>}
          {page === 6 && <RecoverLink rows={rows} recover={relay.recover} />}
          {(page === 3 || page === 6) && <article>{list(found.filter(j => page === 3 ? j.contact || j.rtr : j.resume || j.document || j.localResume || j.localLetter), page)}</article>}
          {page === 4 && <>
            <article className="pad">
              <h3>Upcoming</h3>
              {debrief(agenda)}
            </article>
            <article className="pad">
              <h3>Past and canceled</h3>
              {debrief(meets.filter(x => !agenda.includes(x)))}
            </article>
          </>}
          {page === 5 && <div className="columns">
            <div>
              <article className="pad">
                <h2>Feedback reminders · {feedback.length}</h2>
                <p>Confirm attendance first for past calendar entries. A lesson or practice note completes a debrief.</p>
                {debrief(feedback)}
              </article>
              <article className="pad">
                <h3>Reviewed interviews</h3>
                {debrief(lessons)}
              </article>
            </div>
            <div>
              <article className="pad">
                <h3>Practice list</h3>
                {lessons.some(x => x.m.practice) ? lessons.map(({
                  m,
                  j
                }) => m.practice && <p key={j.id + m.id}>
                  <strong>{j.company}</strong>
                  {m.practice}
                </p>) : <p>Add a practice step in an interview to see it here.</p>}
              </article>
              <article className="pad">
                <h3>Recurring topics</h3>
                {topics.length ? topics.map(t => <p key={t}>{t} · {lessons.filter(x => x.m.topic.trim().toLowerCase() === t).length}</p>) : <p>Tag debriefs with the same topic to track patterns.</p>}
              </article>
            </div>
          </div>}
          {page === 7 && !ref.roundup.length && <article className="pad">
            <h3>Sources</h3>
            <p>Save a source URL on an opportunity to collect leads here.</p>
            {list(found.filter(j => j.source))}
          </article>}
          {page === 7 && ref.roundup.filter(x => matches(x.date + x.note)).map(x => <article className="pad" key={x.date}>
            <a href={x.url} rel="noreferrer" target="_blank">{fmt(x.date)} · Open source</a>
            <p>{x.note}</p>
          </article>)}
          {page === 8 && <div className="columns">
            <article className="pad">
              <h2>Activity</h2>
              {rows.flatMap(j => j.history.map(h => ({
                j,
                h
              }))).sort((a, b) => b.h.at.localeCompare(a.h.at)).map(({
                j,
                h
              }, i) => <button className="activity" key={i} onClick={() => open(j)}>{fmt(h.at.slice(0, 10))} · {j.company} · {h.event}</button>)}
            </article>
            <div>
              {distribution}
              <article className="pad">
                <h3>Interview reviews</h3>
                <p>{lessons.length} reviewed · {feedback.length} pending</p>
              </article>
            </div>
          </div>}
          {page === 9 && installCard}
          {page === 9 && <article className="pad">
            <h2>Private exports</h2>
            <p>Local document links contain IDs only. Back up the Interview Notes folders separately. JSON includes saved transcripts. CSV contains opportunity details only. Keep these copies somewhere private.</p>
            <div className="actions">
              <button className="primary" onClick={() => download(JSON.stringify({
                rows,
                reference: ref
              }, null, 2), 'job-desk-' + today() + '.json')}>Export JSON</button>
              <button className="outline" onClick={() => {
                const k = Array.from(new Set(rows.flatMap(row => Object.keys(row)))).filter(x => !['history', 'interviews'].includes(x)) as (keyof Job)[];
                download([k.join(','), ...rows.map(j => k.map(x => '"' + String(j[x] ?? "").replace(/^\s*[=+@-]/, "'$&").replaceAll('"', '""') + '"').join(','))].join('\r\n'), 'jobs-' + today() + '.csv');
              }}>Export CSV</button>
            </div>
            <h3>Sharing a brief</h3>
            <p>Copy brief includes company names, job IDs, priority actions and outstanding debriefs. Review it before sharing. The dashboard checks for saved changes every 30 seconds. No mailbox connection is required.</p>
            {brief && <textarea rows={10} readOnly onFocus={e => e.target.select()} value={brief} />}
            <p>An unanswered application does not establish continued consideration or rejection.</p>
          </article>}
        </>}
      </div>
    </main>
    {edit && <Editor key={edit.j.id} ticket={relay.ticket?.job === edit.j.id ? relay.ticket : null} linked={linked} dismiss={relay.dismiss} rows={rows} initial={edit.j} start={edit.start} close={() => {
      if (relay.ticket?.job === edit.j.id) relay.dismiss();
      setEditor(null);
    }} commit={j => {
      if (relay.ticket?.job === j.id) relay.dismiss();
      seq.current++;
      setRows(old => [j, ...old.filter(x => x.id !== j.id)]);
      setEditor(null);
      notify('Saved to your desk');
      refresh();
    }} />}
    {toast && <div role="status" className="toast">{toast}</div>}
  </div>;
}
