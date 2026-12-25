import { job, duplicate, type Job } from '../lib/model';
export interface Records {
  list(): Promise<Job[]>;
  write(row: Job, expected: number): Promise<boolean>;
}

export async function save(db: Records, data: unknown, confirmed = false) {
  const row = job.parse(data);
  const rows = await db.list();
  const before = rows.find(x => x.id === row.id);
  if ((before?.rev ?? 0) !== row.rev) throw Error('Version changed. Reopen the job before saving.');
  const matches = rows.filter(other => duplicate(other, row));
  if (!confirmed && matches.length) throw Error('Check possible duplicates before saving.');
  if (new Set(row.interviews.map(i => i.id)).size !== row.interviews.length) throw Error('Repeated interview ID.');
  let event = !before ? 'Added · ' + row.stage : before.stage !== row.stage ? before.stage + ' → ' + row.stage : 'Edited opportunity';
  for (const name of ['localResume', 'localLetter'] as const) {
    if (row[name] !== before?.[name] && (before || row[name])) {
      event += ' · ' + (name === 'localResume' ? 'Résumé' : 'Cover letter') + ' ' + (row[name].slice(0, 8) || 'unlinked');
    }
  }
  row.history = [{
    at: new Date().toISOString(),
    event
  }, ...(before?.history ?? [])].slice(0, 500);
  const prior = row.rev++;
  if (new TextEncoder().encode(JSON.stringify(row)).length > 1500000) throw Error('Record exceeds 1.5 MB. Keep long transcripts in the desktop app.');
  if (!(await db.write(row, prior))) throw Error('Changed elsewhere. Open the latest version.');
  return row;
}
