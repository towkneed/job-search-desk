import { z } from 'zod/v4';
export const stages = ['Lead', 'In progress', 'Applied', 'Submitted', 'Interview', 'Offer', 'On hold', 'Closed'] as const;
const str = z.string().max(500).default(''),
  long = z.string().max(12000).default(''),
  day = z.union([z.literal(''), z.iso.date()]).default('');
export const webUrl = z.url({
  protocol: /^https?$/
}).refine(value => {
  if (!URL.canParse(value)) return false;
  const url = new URL(value);
  return !url.username && !url.password;
}, 'Remove credentials from the URL.');
const url = z.union([z.literal(''), webUrl]).default('');
export const interview = z.object({
  id: z.string().min(1).max(80),
  date: z.iso.date(),
  time: str,
  label: str,
  contact: str,
  status: z.enum(['Scheduled', 'Completed', 'Canceled']).default('Scheduled'),
  notes: long,
  feedback: long,
  transcript: z.string().max(300000).default(''),
  strength: long,
  improve: long,
  lesson: long,
  practice: long,
  topic: str
}).strict();
const localRef = z.union([z.literal(''), z.string().regex(/^[a-f0-9]{32}$/)]).default('');
export const job = z.object({
  localResume: localRef,
  localLetter: localRef,
  id: z.string().regex(/^[A-Za-z0-9_-]{1,80}$/),
  company: z.string().trim().min(1).max(160),
  role: z.string().trim().min(1).max(250),
  stage: z.enum(stages).default('Lead'),
  client: str,
  req: str,
  location: str,
  pay: str,
  contact: str,
  email: str,
  phone: str,
  rtr: str,
  link: url,
  source: url,
  resume: str,
  document: url,
  notes: long,
  next: str,
  closeReason: str,
  priority: z.boolean().default(false),
  deadline: day,
  follow: day,
  applied: day,
  interviews: z.array(interview).max(50).default([]),
  history: z.array(z.object({
    at: z.string(),
    event: z.string().max(750)
  })).max(2000).default([]),
  rev: z.number().int().nonnegative().default(0)
}).strict();
export type Job = z.infer<typeof job>;
export type Meet = z.infer<typeof interview>;
export const blank = (j: Partial<Job> = {}) => job.parse({
  id: 'J-' + crypto.randomUUID(),
  company: ' ',
  role: ' ',
  ...j,
  ...(!j.company ? {
    company: 'New company'
  } : {}),
  ...(!j.role ? {
    role: 'New role'
  } : {})
});

export function today() {
  return new Intl.DateTimeFormat('sv-SE', {}).format(new Date());
}

export function duplicate(a: Job, b: Job) {
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
  return a.id !== b.id && (!!a.req && norm(a.req) === norm(b.req) || !!a.link && a.link === b.link || !!a.role && norm(a.role) === norm(b.role) && [a.company, a.client].some(k => k && [b.company, b.client].some(v => norm(k) === norm(v))));
}

export function due(i: Meet) {
  return i.status === 'Completed' || i.status === 'Scheduled' && i.date < today();
}

export function review(i: Meet) {
  return !due(i) ? i.status : i.status === 'Scheduled' ? 'Confirm attendance' : i.lesson || i.practice ? 'Reviewed' : i.notes || i.feedback || i.transcript ? 'Analyze' : 'Add feedback';
}
