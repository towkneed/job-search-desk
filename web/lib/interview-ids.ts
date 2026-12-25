import type { Job } from './model';

// Keep this projection explicit. Interview notes, contact data and transcripts
// must never be included in the desktop picker.

export function pickerResponse(request: string, rows: Job[]) {
  if (!/^[0-9a-f]{32}$/.test(request)) {
    return new Response('Use Sync IDs in Interview Notes.', {
      status: 400
    });
  }
  return Response.json({
    format: 'interview-notes/ids-v1',
    request,
    generated: new Date().toISOString(),
    jobs: rows.map(({
      id,
      company,
      role,
      interviews,
      localResume,
      localLetter
    }) => ({
      id,
      company,
      role,
      localResume: localResume || "",
      localLetter: localLetter || "",
      interviews: interviews.map(({
        id,
        date,
        time,
        label,
        status
      }) => ({
        id,
        date,
        time,
        label,
        status
      }))
    }))
  }, {
    headers: {
      'content-disposition': 'attachment; filename="interview-ids-' + request + '.json"',
      'cache-control': 'private, no-store',
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'no-referrer'
    }
  });
}
