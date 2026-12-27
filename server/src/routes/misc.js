import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { env } from '../config/env.js';
import { many, one, query } from '../config/db.js';
import { requireRole } from '../middleware/auth.js';
import { SKILL_NAMES } from '../services/skills.js';
import { notFound } from '../utils/errors.js';

export const misc = Router();

misc.get('/health', async (_req, res) => {
  await query('select 1');
  res.json({ ok: true });
});

misc.get('/meta', async (_req, res) => res.json({
  departments: await many('select id, code, name from departments order by name'),
  skills: SKILL_NAMES,
  demo: env.DEMO_MODE,
}));

/** Anyone holding a printed NOC can check it. Shows only what is already on the certificate. */
misc.get('/certificates/:code', rateLimit({ windowMs: 60_000, limit: 30, standardHeaders: 'draft-7', legacyHeaders: false }), async (req, res) => {
  const noc = await one(
    `select n.code, n.issued_at, u.full_name as student, s.roll_no, d.name as department, i.title, c.name as company, i.city, i.starts_on, i.duration_weeks,
            f.full_name as issued_by, fp.designation as issuer_designation, a.status
       from certificates n join applications a on a.id = n.application_id join internships i on i.id = a.internship_id
       join companies c on c.id = i.company_id join students s on s.user_id = a.student_id join users u on u.id = a.student_id
       join departments d on d.id = s.department_id join users f on f.id = n.issued_by left join faculty fp on fp.user_id = n.issued_by
      where n.code = $1`, [String(req.params.code).trim().toUpperCase()]);
  if (!noc) throw notFound('Certificate');
  res.json({ certificate: noc });
});

misc.get('/notifications', requireRole(), async (req, res) => {
  const notifications = await many('select id, title, link, read_at, created_at from notifications where user_id = $1 order by created_at desc, id desc limit 30', [req.user.id]);
  const { unread } = await one('select count(*) as unread from notifications where user_id = $1 and read_at is null', [req.user.id]);
  res.json({ notifications, unread });
});

misc.post('/notifications/read', requireRole(), async (req, res) => {
  await query('update notifications set read_at = now() where user_id = $1 and read_at is null', [req.user.id]);
  res.status(204).end();
});

/** Every student in the faculty member's department, with where their internship stands. */
misc.get('/faculty/students', requireRole('faculty'), async (req, res) => res.json({
  students: await many(
    `select s.user_id as id, u.full_name, s.roll_no, s.grad_year, s.cgpa, a.id as application_id, a.status, a.title, a.company, a.duration_weeks,
            (select count(*) from progress_reports p where p.application_id = a.id) as reports,
            (select count(*) from progress_reports p where p.application_id = a.id and p.reviewed_at is null) as to_review,
            (select count(*) from applications x where x.student_id = s.user_id) as applications
       from students s join users u on u.id = s.user_id
       left join lateral (select a.id, a.status, i.title, c.name as company, i.duration_weeks from applications a
              join internships i on i.id = a.internship_id join companies c on c.id = i.company_id
             where a.student_id = s.user_id and a.status in ('accepted', 'approved', 'completed')
             order by a.status = 'completed', a.updated_at desc limit 1) a on true
      where s.department_id = $1 order by u.full_name`, [req.user.department_id]),
}));
