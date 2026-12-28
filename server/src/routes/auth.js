import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { env } from '../config/env.js';
import { one, query, transaction } from '../config/db.js';
import { endSession, requireRole, startSession } from '../middleware/auth.js';
import { audit, notify } from '../services/activity.js';
import { badRequest, conflict, notFound, unauthorized } from '../utils/errors.js';
import { validate } from '../utils/validate.js';

export const HASH_ROUNDS = env.NODE_ENV === 'test' ? 4 : 12;
// Compared against when the email is unknown, so both failures take the same time.
const DUMMY_HASH = bcrypt.hashSync('no such account', HASH_ROUNDS);

const limiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  skip: () => env.NODE_ENV === 'test',
  message: { error: 'Too many attempts. Wait 15 minutes and try again.' },
});

export const email = z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address.'));
export const password = z.string().min(10, 'Use at least 10 characters.')
  .refine((v) => Buffer.byteLength(v) <= 72, 'Use a shorter password.');
export const fullName = z.string().trim().min(2, 'Enter your full name.').max(100);
export const webAddress = z.string().trim().max(200).pipe(z.url({ protocol: /^https?$/, message: 'Start with https://' }));
export const companyFields = z.object({
  name: z.string().trim().min(2, 'Enter the company name.').max(120),
  industry: z.string().trim().min(2, 'Enter the industry.').max(60),
  city: z.string().trim().min(2, 'Enter the city.').max(60),
  website: webAddress,
});

const registration = z.discriminatedUnion('role', [
  z.object({
    role: z.literal('student'), email, password, full_name: fullName,
    department_id: z.coerce.number().int('Choose your department.').positive('Choose your department.'),
    roll_no: z.string().trim().min(3, 'Enter your roll number.').max(30),
    grad_year: z.coerce.number().int().min(2020, 'Enter a four-digit year.').max(2040, 'Enter a four-digit year.'),
  }),
  z.object({ role: z.literal('recruiter'), email, password, full_name: fullName, company: companyFields }),
], { error: 'Choose student or recruiter.' });

const publicUser = ({ id, email: e, full_name, role, company_id, department_id }) => ({ id, email: e, full_name, role, company_id, department_id });

export const auth = Router();

auth.post('/register', limiter, async (req, res) => {
  const input = validate(registration, req.body);
  // Anyone can open the demo admin account and see this address, so a demo never takes a real one.
  if (env.DEMO_MODE && !input.email.endsWith('.example')) {
    throw badRequest('Check the highlighted fields.', { email: 'This is a public demo. Use a made-up address, such as you@college.example.' });
  }
  const hash = await bcrypt.hash(input.password, HASH_ROUNDS);
  const user = await transaction(async (db) => {
    const created = await one(
      'insert into users (email, password_hash, full_name, role) values ($1, $2, $3, $4) on conflict do nothing returning *',
      [input.email, hash, input.full_name, input.role], db);
    if (!created) throw conflict('An account with this email already exists. Log in instead.');
    if (input.role === 'student') {
      if (!(await one('select 1 from departments where id = $1', [input.department_id], db))) {
        throw badRequest('Check the highlighted fields.', { department_id: 'Choose your department.' });
      }
      const added = await one(
        `insert into students (user_id, department_id, roll_no, grad_year) values ($1, $2, $3, $4)
         on conflict (roll_no) do nothing returning department_id`,
        [created.id, input.department_id, input.roll_no.toUpperCase(), input.grad_year], db);
      if (!added) throw conflict('This roll number already has an account. Contact the placement office if that is not you.');
      created.department_id = added.department_id;
    } else {
      const c = input.company;
      const company = await one(
        'insert into companies (name, industry, city, website) values ($1, $2, $3, $4) on conflict do nothing returning id',
        [c.name, c.industry, c.city, c.website], db);
      if (!company) throw conflict('This company is already registered. Ask the placement office to add you to it.');
      await db.query('insert into recruiters (user_id, company_id) values ($1, $2)', [created.id, company.id]);
      created.company_id = company.id;
      const admins = (await db.query("select id from users where role = 'admin'")).rows.map((r) => r.id);
      await notify(db, admins, `${c.name} is waiting to be verified`, '/admin/companies');
      await audit(db, created.id, 'Registered company', 'company', company.id, c.name);
    }
    return created;
  });
  startSession(res, user);
  res.status(201).json({ user: publicUser(user) });
});

auth.post('/login', limiter, async (req, res) => {
  const input = validate(z.object({ email, password: z.string().min(1, 'Enter your password.') }), req.body);
  const user = await one('select * from users where email = $1', [input.email]);
  const ok = await bcrypt.compare(input.password, user?.password_hash ?? DUMMY_HASH);
  if (!user || !ok) throw unauthorized('That email and password do not match.');
  if (user.status !== 'active') throw unauthorized('This account is suspended. Contact the placement office.');
  await query('update users set last_login_at = now() where id = $1', [user.id]);
  startSession(res, user);
  res.json({ user: publicUser(user) });
});

/** One-click entry to the seeded accounts. Off unless DEMO_MODE=true. */
auth.post('/demo', async (req, res) => {
  if (!env.DEMO_MODE) throw notFound();
  const { role } = validate(z.object({ role: z.enum(['student', 'recruiter', 'faculty', 'admin']) }), req.body);
  const user = await one("select * from users where email = $1 and status = 'active'", [`${role}@demo.internhub.example`]);
  if (!user) throw notFound('Demo account');
  startSession(res, user);
  res.json({ user: publicUser(user) });
});

auth.post('/logout', (_req, res) => {
  endSession(res);
  res.status(204).end();
});

auth.get('/me', (req, res) => res.json({ user: req.user ? publicUser(req.user) : null }));

auth.post('/password', limiter, requireRole(), async (req, res) => {
  const input = validate(z.object({ current: z.string(), next: password }), req.body);
  if (env.DEMO_MODE && req.user.email.endsWith('@demo.internhub.example')) throw badRequest('Demo accounts keep their password.');
  const row = await one('select password_hash from users where id = $1', [req.user.id]);
  if (!(await bcrypt.compare(input.current, row.password_hash))) {
    throw badRequest('Check the highlighted fields.', { current: 'This is not your current password.' });
  }
  const user = await one('update users set password_hash = $2, token_version = token_version + 1 where id = $1 returning *',
    [req.user.id, await bcrypt.hash(input.next, HASH_ROUNDS)]);
  startSession(res, user);
  res.status(204).end();
});
