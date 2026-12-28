import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { env } from '../config/env.js';
import { many, one, transaction } from '../config/db.js';
import { requireRole } from '../middleware/auth.js';
import { audit, notify } from '../services/activity.js';
import { toCsv } from '../utils/csv.js';
import { badRequest, conflict, notFound } from '../utils/errors.js';
import { validate } from '../utils/validate.js';
import { HASH_ROUNDS, email, fullName, password } from './auth.js';

const id = z.coerce.number().int().positive().max(2147483647);

export const admin = Router();
admin.use(requireRole('admin'));

admin.get('/overview', async (_req, res) => {
  const [totals, funnel, departments, skills, weeks] = await Promise.all([
    one(`select (select count(*) from students) as students,
                (select count(*) from companies where status = 'verified') as companies,
                (select count(*) from companies where status = 'pending') as pending_companies,
                (select count(*) from internships where status = 'open' and apply_by >= current_date) as open_internships,
                (select count(*) from applications) as applications,
                (select count(distinct student_id) from applications where status in ('approved', 'completed')) as placed`),
    many('select status, count(*) as count from applications group by status'),
    many(`select d.name, count(distinct s.user_id) as students,
                 count(distinct s.user_id) filter (where a.status in ('approved', 'completed')) as placed
            from departments d left join students s on s.department_id = d.id left join applications a on a.student_id = s.user_id
           group by d.id order by d.name`),
    many(`select k.name, count(*) as wanted, (select count(*) from student_skills x where x.skill_id = k.id) as have
            from internship_skills x join skills k on k.id = x.skill_id join internships i on i.id = x.internship_id
           where i.status = 'open' and x.required group by k.id order by wanted desc, k.name limit 8`),
    many(`select w::date as week, count(a.id) as count
            from generate_series(date_trunc('week', now()) - interval '9 weeks', date_trunc('week', now()), interval '1 week') w
            left join applications a on date_trunc('week', a.created_at) = w group by w order by w`),
  ]);
  res.json({ totals, funnel, departments, skills, weeks });
});

admin.get('/companies', async (_req, res) => res.json({
  companies: await many(`select c.*, u.full_name as contact, u.email as contact_email,
      (select count(*) from internships i where i.company_id = c.id) as internships
    from companies c left join lateral (select u.full_name, u.email from recruiters r join users u on u.id = r.user_id where r.company_id = c.id order by u.id limit 1) u on true
    order by c.status = 'pending' desc, c.created_at desc`),
}));

admin.post('/companies/:id/decision', async (req, res) => {
  const v = validate(z.object({ status: z.enum(['verified', 'rejected']), note: z.string().trim().max(500).default('') }), req.body);
  if (v.status === 'rejected' && !v.note) throw badRequest('Add a reason so the company knows what to fix.', { note: 'Add a reason.' });
  await transaction(async (db) => {
    const company = await one('update companies set status = $2, status_note = $3, decided_by = $4, decided_at = now() where id = $1 returning id, name',
      [validate(id, req.params.id), v.status, v.note || null, req.user.id], db);
    if (!company) throw notFound('Company');
    const people = (await db.query('select user_id from recruiters where company_id = $1', [company.id])).rows.map((r) => r.user_id);
    await notify(db, people, v.status === 'verified' ? `${company.name} is verified. You can publish internships now` : `${company.name} was not verified: ${v.note}`, '/dashboard');
    await audit(db, req.user.id, v.status === 'verified' ? 'Verified company' : 'Rejected company', 'company', company.id, v.note ? `${company.name}: ${v.note}` : company.name);
  });
  res.json({ ok: true });
});

admin.get('/users', async (req, res) => {
  const f = validate(z.object({ q: z.string().trim().max(100).default(''), role: z.preprocess((v) => v || undefined, z.enum(['student', 'recruiter', 'faculty', 'admin']).optional()) }), req.query);
  const like = `%${f.q.replace(/[\\%_]/g, '\\$&')}%`;
  res.json({
    users: await many(`select u.id, u.full_name, u.email, u.role, u.status, u.created_at, u.last_login_at, coalesce(d.name, c.name) as belongs_to
      from users u left join students s on s.user_id = u.id left join faculty f on f.user_id = u.id
      left join departments d on d.id = coalesce(s.department_id, f.department_id)
      left join recruiters r on r.user_id = u.id left join companies c on c.id = r.company_id
      where (u.full_name ilike $1 or u.email ilike $1) and ($2::user_role is null or u.role = $2) order by u.full_name limit 200`, [like, f.role ?? null]),
  });
});

const isDemoAccount = async (userId) => env.DEMO_MODE && Boolean(await one("select 1 from users where id = $1 and email like '%@demo.internhub.example'", [userId]));

admin.post('/users/:id/status', async (req, res) => {
  const v = validate(z.object({ status: z.enum(['active', 'suspended']) }), req.body);
  const target = validate(id, req.params.id);
  if (target === req.user.id) throw conflict('You cannot suspend your own account.');
  if (await isDemoAccount(target)) throw conflict('Demo accounts cannot be suspended.');
  await transaction(async (db) => {
    const user = await one('update users set status = $2, token_version = token_version + 1 where id = $1 returning full_name', [target, v.status], db);
    if (!user) throw notFound('User');
    await audit(db, req.user.id, v.status === 'suspended' ? 'Suspended account' : 'Restored account', 'user', target, user.full_name);
  });
  res.json({ ok: true });
});

/** For someone who forgot their password and came to the office. It also ends their open sessions. */
admin.post('/users/:id/password', async (req, res) => {
  const v = validate(z.object({ password }), req.body);
  const target = validate(id, req.params.id);
  if (await isDemoAccount(target)) throw conflict('Demo accounts keep their password.');
  const hash = await bcrypt.hash(v.password, HASH_ROUNDS);
  await transaction(async (db) => {
    const user = await one('select full_name, role from users where id = $1 for update', [target], db);
    if (!user) throw notFound('User');
    if (user.role === 'admin') throw conflict('Placement office accounts can only change their own password, from their profile.');
    await db.query('update users set password_hash = $2, token_version = token_version + 1 where id = $1', [target, hash]);
    await audit(db, req.user.id, 'Set a new password', 'user', target, user.full_name);
  });
  res.json({ ok: true });
});

/** Faculty never sign themselves up, and a second recruiter joins an existing company only through here. */
admin.post('/accounts', async (req, res) => {
  const v = validate(z.discriminatedUnion('role', [
    z.object({ role: z.literal('faculty'), email, password, full_name: fullName, department_id: id, designation: z.string().trim().max(80).default('') }),
    z.object({ role: z.literal('recruiter'), email, password, full_name: fullName, company_id: id, designation: z.string().trim().max(80).default('') }),
  ]), req.body);
  const hash = await bcrypt.hash(v.password, HASH_ROUNDS);
  await transaction(async (db) => {
    const user = await one('insert into users (email, password_hash, full_name, role) values ($1, $2, $3, $4) on conflict do nothing returning id',
      [v.email, hash, v.full_name, v.role], db);
    if (!user) throw conflict('An account with this email already exists.');
    const [table, column, value] = v.role === 'faculty' ? ['faculty', 'department_id', v.department_id] : ['recruiters', 'company_id', v.company_id];
    await db.query(`insert into ${table} (user_id, ${column}, designation) values ($1, $2, $3)`, [user.id, value, v.designation || null]);
    await audit(db, req.user.id, `Added ${v.role} account`, 'user', user.id, v.full_name);
  });
  res.status(201).json({ ok: true });
});

const PLACEMENT_COLUMNS = {
  student: 'Student', roll_no: 'Roll number', department: 'Department', grad_year: 'Class of', title: 'Internship', company: 'Company',
  stipend_monthly: 'Stipend a month (INR)', starts_on: 'Starts on', duration_weeks: 'Weeks', state: 'State', code: 'NOC', issued_on: 'NOC issued on',
};

/** Every student with an NOC, for the college's own records and reports. */
admin.get('/placements.csv', async (_req, res) => {
  const rows = await many(`select u.full_name as student, s.roll_no, d.name as department, s.grad_year, i.title, c.name as company,
      i.stipend_monthly, i.starts_on, i.duration_weeks, case a.status when 'completed' then 'Completed' else 'Approved' end as state,
      n.code, to_char(n.issued_at at time zone 'Asia/Kolkata', 'YYYY-MM-DD') as issued_on
    from certificates n join applications a on a.id = n.application_id join internships i on i.id = a.internship_id
    join companies c on c.id = i.company_id join students s on s.user_id = a.student_id join users u on u.id = s.user_id
    join departments d on d.id = s.department_id order by d.name, u.full_name, n.issued_at`);
  res.type('text/csv').attachment('placements.csv').send(toCsv(PLACEMENT_COLUMNS, rows));
});

admin.get('/audit', async (_req, res) => res.json({
  entries: await many(`select l.id, l.action, l.detail, l.created_at, u.full_name as actor from audit_log l
    left join users u on u.id = l.actor_id order by l.created_at desc, l.id desc limit 100`),
}));
