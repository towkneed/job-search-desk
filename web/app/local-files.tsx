import { useEffect, useState } from 'react';
import { FileText, FolderOpen, History, Monitor, Unlink } from 'lucide-react';
import type { Job } from '@/lib/model';
import { accepted, field, title, makeLink, type Kind } from '@/lib/local-files';
import { rememberPick, forgetPick } from './return-link';

export function LocalFiles({
  job,
  patch
}: {
  job: Job;
  patch: (p: Partial<Job>) => void;
}) {
  const [note, show] = useState(''),
    [code, setCode] = useState('');
  useEffect(() => {
    show('');
  }, [job.rev]);
  function launch(kind: Kind, action: 'choose' | 'open' | 'history') {
    let key = job[field[kind]] || '';
    if (action === 'choose') {
      key = crypto.randomUUID().replaceAll('-', '');
      rememberPick(job, kind, key);
      show('Choose the file in Interview Notes, then select Link to Job Desk. Job Desk will reopen this job.');
    } else show('Check Interview Notes on this PC. If nothing opens, see setup below.');
    window.location.href = makeLink(job.id, kind, action, key);
  }
  function paste() {
    const t = accepted(code, job.id, {}, true);
    if (!t) {
      show('Use a link code from Interview Notes for ' + job.id + '. A file path or another job’s code won’t work.');
      return;
    }
    forgetPick(job.id, t.kind);
    patch({
      [field[t.kind]]: t.key
    });
    show(title[t.kind] + ' · ' + t.key.slice(0, 8) + ' selected. Save changes to keep this link.');
    setCode('');
  }
  return <section className="localDocs span">
    <h3><Monitor /> Local documents</h3>
    <p>Interview Notes keeps the files on your PC. Only a version ID is saved here.</p>
    {!job.rev ? <p className="warn">Save this opportunity first, then reopen it to link a file.</p> : <>
      {(['resume', 'letter'] as const).map(kind => {
        const key = job[field[kind]];
        return <div className="docRow" key={kind}>
        <FileText />
        <div className="docLabel">
          <strong>{title[kind]}</strong>
          <span>{key ? 'Version ' + key.slice(0, 8) : 'No local link'}</span>
        </div>
        <div className="docButtons">
          {key && <button className="outline" onClick={() => launch(kind, 'open')} aria-label={'Open ' + title[kind]}><FolderOpen /> Open</button>}
          <button className={key ? 'outline' : 'primary'} aria-label={(key ? 'Change ' : 'Select ') + title[kind]} onClick={() => launch(kind, 'choose')}>{key ? 'Change' : 'Select file'}</button>
          <button aria-label={title[kind] + ' version history'} title="Local version history" onClick={() => launch(kind, 'history')}><History /> History</button>
          {key && <button aria-label={'Unlink ' + title[kind]} title="Unlink without deleting" onClick={() => {
              forgetPick(job.id, kind);
              patch({
                [field[kind]]: ''
              });
              show('Save changes to unlink. Local copies will be kept.');
            }}><Unlink /></button>}
        </div>
      </div>;
      })}
      {note && <p className="docStatus" role="status">{note}</p>}
      <details>
        <summary>Setup or paste a link code</summary>
        <p>On Ubuntu, run <code>bash install.sh</code> in the desktop directory. Allow Chrome to open Interview Notes. Use the same Chrome profile for both windows.</p>
        <p>If the picker doesn’t open, choose {job.id} in Interview Notes, add a file or select a version, then choose Copy link code. Keep that window open while you paste.</p>
        <div className="codeRow">
          <input aria-label="Local link code" maxLength={150} autoComplete="off" spellCheck={false} placeholder="IN3:…" value={code} onChange={e => setCode(e.target.value)} />
          <button disabled={!code} className="outline" onClick={paste}>Use code</button>
        </div>
      </details>
    </>}
  </section>;
}
