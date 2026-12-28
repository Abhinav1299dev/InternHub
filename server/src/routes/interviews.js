import { Router } from 'express';
import { z } from 'zod';
import { requireRole } from '../middleware/auth.js';
import { cancelInterview, changeInterview, interviewDetails, replyToInterview, scheduleInterview, upcomingInterviews } from '../services/interviews.js';
import { calendarEvent } from '../utils/ics.js';
import { validate } from '../utils/validate.js';

const id = z.coerce.number().int().positive().max(2147483647);
const YEAR = 366 * 86400_000;
const PLACE = { online: 'Add the meeting link.', onsite: 'Add the address.', phone: 'Add the phone number.' };

const isWebLink = (v) => { try { return new URL(v).protocol === 'https:'; } catch { return false; } };

const details = z.object({
  // With a time zone, so 3 pm in Pune is never read as 3 pm on the server.
  starts_at: z.string('Choose a date and time.').datetime({ offset: true, message: 'Choose a date and time.' }).transform((v) => new Date(v))
    .refine((d) => d.getTime() < Date.now() + YEAR, 'Choose a time within the next year.'),
  minutes: z.coerce.number('Enter a number.').int().min(10, 'At least 10 minutes.').max(240, 'Up to 4 hours.'),
  mode: z.enum(['online', 'onsite', 'phone'], 'Choose how you will meet.'),
  place: z.string().trim().max(500, 'Keep this under 500 characters.').default(''),
  note: z.string().trim().max(1000, 'Keep this under 1,000 characters.').default(''),
}).superRefine((v, ctx) => {
  if (!v.place) ctx.addIssue({ code: 'custom', path: ['place'], message: PLACE[v.mode] });
  else if (v.mode === 'online' && !isWebLink(v.place)) ctx.addIssue({ code: 'custom', path: ['place'], message: 'Paste the full link, starting with https://' });
});

/** Mounted under /applications/:id/interviews. */
export const scheduling = Router({ mergeParams: true });
scheduling.post('/', requireRole('recruiter'), async (req, res) => {
  const application = validate(id, req.params.id);
  res.status(201).json(await scheduleInterview(req.user, application, validate(details, req.body)));
});

export const interviews = Router();
interviews.use(requireRole());

interviews.get('/', async (req, res) => res.json({ interviews: await upcomingInterviews(req.user) }));

interviews.put('/:id', requireRole('recruiter'), async (req, res) => {
  res.json(await changeInterview(req.user, validate(id, req.params.id), validate(details, req.body)));
});

interviews.post('/:id/cancel', requireRole('recruiter'), async (req, res) => {
  const v = validate(z.object({ reason: z.string().trim().max(500).default('') }), req.body);
  res.json(await cancelInterview(req.user, validate(id, req.params.id), v.reason));
});

interviews.post('/:id/reply', requireRole('student'), async (req, res) => {
  const v = validate(z.object({ reply: z.enum(['confirmed', 'new_time']), note: z.string().trim().max(500, 'Keep this under 500 characters.').default('') }), req.body);
  res.json(await replyToInterview(req.user, validate(id, req.params.id), v.reply, v.note));
});

interviews.get('/:id/calendar.ics', requireRole('student', 'recruiter'), async (req, res) => {
  const v = await interviewDetails(req.user, validate(id, req.params.id));
  const other = req.user.role === 'student' ? v.company : v.student;
  res.type('text/calendar').attachment('interview.ics').send(calendarEvent({
    uid: `interview-${v.id}@internhub`, revision: v.revision, updated: v.updated_at, start: v.starts_at, minutes: v.minutes,
    title: `Interview with ${other}, ${v.title}`, place: v.place, note: v.note, cancelled: v.status === 'cancelled',
  }));
});
