import { z } from 'zod/v4';
import { job, webUrl } from './model';

/** Validate the whole snapshot before replacing a known-good desk. */
export const snapshot = z.object({
  rows: job.array(),
  reference: z.object({
    legacy: z.string().array(),
    roundup: z.object({
      date: z.iso.date(),
      url: webUrl,
      note: z.string()
    }).array()
  }),
  demo: z.boolean()
});

/** A successful HTTP response is insufficient if a proxy returns another record. */

export function savedJob(data: unknown, id: string) {
  const saved = job.parse(data);
  if (saved.id !== id || !saved.rev) throw Error('The server did not confirm this job. Reopen it before retrying.');
  return saved;
}

/** Keep a single expiry per desk. Dispose it on unmount. */

export function notificationTimer(clear: () => void) {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  const stop = () => clearTimeout(timeout);
  return {
    stop,
    restart() {
      stop();
      timeout = setTimeout(clear, 3500);
    }
  };
}
