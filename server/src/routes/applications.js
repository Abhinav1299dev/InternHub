import { Router } from 'express';
import { z } from 'zod';
import { many, one, transaction } from '../config/db.js';
import { requireRole } from '../middleware/auth.js';
import { notify } from '../services/activity.js';
import { INTERNSHIP, LISTED, openIdf } from '../services/internships.js';
import { interviewsFor } from '../services/interviews.js';
import { scoreMatch } from '../services/matching.js';
import { studentsForMatching } from '../services/students.js';
import { canSee, moveApplication, nextSteps } from '../services/workflow.js';
import { badRequest, conflict, notFound } from '../utils/errors.js';
import { LOGO } from '../services/internships.js';
import { validate } from '../utils/validate.js';
import { scheduling } from './interviews.js';

const id = z.coerce.number().int().positive().max(2147483647);
const STATUSES = ['applied', 'under_review', 'shortlisted', 'offered', 'accepted', 'approved', 'completed', 'rejected', 'withdrawn', 'declined'];

const SELECT = `
  select a.id, a.status, a.cover_note, a.created_at, a.updated_at, a.student_id, a.internship_id,
         i.title, i.city, i.mode, i.stipend_monthly, i.duration_weeks, i.starts_on, i.min_cgpa, i.company_id, c.name as company, ${LOGO} as logo,
         u.full_name as student, s.roll_no, s.cgpa, s.grad_year, s.headline, s.department_id, d.name as department,
         exists (select 1 from resumes r where r.student_id = a.student_id) as has_resume, n.code as noc_code
    from applications a
    join internships i on i.id = a.internship_id
    join companies c on c.id = i.company_id
    join students s on s.user_id = a.student_id
    join users u on u.id = a.student_id
    join departments d on d.id = s.department_id
    left join certificates n on n.application_id = a.id`;

const SCOPE = { student: ['a.student_id', 'id'], recruiter: ['i.company_id', 'company_id'], faculty: ['s.department_id', 'department_id'] };

export const applications = Router();
applications.use(requireRole());

applications.get('/', async (req, res) => {
  const f = validate(z.object({ status: z.enum(STATUSES).optional(), internship: id.optional() }), req.query);
  const where = ['true'];
  const params = [];
  const scope = SCOPE[req.user.role];
  if (scope) where.push(`${scope[0]} = $${params.push(req.user[scope[1]])}`);
  if (f.status) where.push(`a.status = $${params.push(f.status)}`);
  if (f.internship) where.push(`a.internship_id = $${params.push(f.internship)}`);
  let rows = await many(`${SELECT} where ${where.join(' and ')} order by a.updated_at desc, a.id desc limit 500`, params);

  if (req.user.role === 'recruiter' && f.internship && rows.length) {
    const [job, students, idf] = await Promise.all([
      one(`${INTERNSHIP} where i.id = $1`, [f.internship]),
      studentsForMatching('s.user_id = any($1)', [rows.map((r) => r.student_id)]),
      openIdf(),
    ]);
    const byId = new Map(students.map((s) => [s.user_id, scoreMatch(s, job, idf)]));
    rows = rows.map((r) => ({ ...r, match: byId.get(r.student_id) })).sort((a, b) => b.match.score - a.match.score);
  }
  res.json({ applications: rows });
});

applications.post('/', requireRole('student'), async (req, res) => {
  const v = validate(z.object({ internship_id: id, cover_note: z.string().trim().max(2000, 'Keep this under 2,000 characters.').default('') }), req.body);
  const created = await transaction(async (db) => {
    const job = await one(`select i.id, i.title, i.min_cgpa, i.posted_by from internships i join companies c on c.id = i.company_id
      where i.id = $1 and ${LISTED} for share of i`, [v.internship_id], db);
    if (!job) throw conflict('This internship is no longer taking applications.');
    const me = await one('select cgpa, exists (select 1 from resumes where student_id = $1) as has_resume from students where user_id = $1', [req.user.id], db);
    if (!me.has_resume) throw badRequest('Upload your résumé to your profile before you apply.');
    if (job.min_cgpa > 0 && me.cgpa === null) throw badRequest('This internship has a CGPA requirement. Add your CGPA to your profile first.');
    if (job.min_cgpa > 0 && me.cgpa < job.min_cgpa) throw badRequest(`This internship needs a CGPA of ${job.min_cgpa} or higher.`);
    const app = await one('insert into applications (internship_id, student_id, cover_note) values ($1, $2, $3) on conflict do nothing returning id, status',
      [job.id, req.user.id, v.cover_note], db);
    if (!app) throw conflict('You have already applied to this internship.');
    await db.query("insert into application_events (application_id, actor_id, to_status) values ($1, $2, 'applied')", [app.id, req.user.id]);
    await notify(db, job.posted_by, `${req.user.full_name} applied for ${job.title}`, `/applications/${app.id}`);
    return app;
  });
  res.status(201).json({ application: created });
});

async function visible(req) {
  const app = await one(`${SELECT} where a.id = $1`, [validate(id, req.params.id)]);
  if (!app || !canSee(req.user, app)) throw notFound('Application');
  return app;
}

applications.get('/:id', async (req, res) => {
  const app = await visible(req);
  const [events, reports, skills, interviews] = await Promise.all([
    many(`select e.id, e.from_status, e.to_status, e.note, e.created_at, u.full_name as actor, u.role as actor_role
      from application_events e join users u on u.id = e.actor_id where e.application_id = $1 order by e.created_at, e.id`, [app.id]),
    many(`select p.*, u.full_name as reviewer from progress_reports p left join users u on u.id = p.reviewed_by
      where p.application_id = $1 order by p.week_no desc`, [app.id]),
    many('select k.name from student_skills x join skills k on k.id = x.skill_id where x.student_id = $1 order by 1', [app.student_id]),
    interviewsFor(req.user, app.id),
  ]);
  res.json({ application: { ...app, events, reports, interviews, skills: skills.map((s) => s.name), next: nextSteps(req.user.role, app.status) } });
});

applications.use('/:id/interviews', scheduling);

applications.post('/:id/status', async (req, res) => {
  const v = validate(z.object({ status: z.enum(STATUSES), note: z.string().trim().max(1000).default('') }), req.body);
  res.json(await moveApplication(req.user, validate(id, req.params.id), v.status, v.note));
});

applications.post('/:id/reports', requireRole('student'), async (req, res) => {
  const app = await visible(req);
  if (app.status !== 'approved') throw conflict('Weekly reports open once your NOC is issued.');
  if (app.starts_on > new Date().toISOString().slice(0, 10)) throw conflict('Weekly reports open on your start date.');
  const v = validate(z.object({
    week_no: z.coerce.number().int().min(1).max(app.duration_weeks, `This internship is ${app.duration_weeks} weeks long.`),
    hours: z.coerce.number('Enter a number.').int().min(0).max(80, 'Enter 80 hours or fewer.'),
    summary: z.string().trim().min(30, 'Write at least a sentence or two.').max(3000),
  }), req.body);
  await transaction(async (db) => {
    const row = await one(`insert into progress_reports (application_id, week_no, hours, summary) values ($1, $2, $3, $4)
      on conflict do nothing returning id`, [app.id, v.week_no, v.hours, v.summary], db);
    if (!row) throw conflict(`You have already sent the report for week ${v.week_no}.`);
    const staff = (await db.query('select user_id from faculty where department_id = $1', [app.department_id])).rows;
    await notify(db, staff.map((f) => f.user_id), `${app.student} sent the week ${v.week_no} report`, `/applications/${app.id}`);
  });
  res.status(201).json({ ok: true });
});

applications.post('/:id/reports/:reportId/feedback', requireRole('faculty'), async (req, res) => {
  const app = await visible(req);
  const v = validate(z.object({ feedback: z.string().trim().min(2, 'Write some feedback.').max(1500) }), req.body);
  await transaction(async (db) => {
    const row = await one('update progress_reports set feedback = $3, reviewed_by = $4, reviewed_at = now() where id = $1 and application_id = $2 returning week_no',
      [validate(id, req.params.reportId), app.id, v.feedback, req.user.id], db);
    if (!row) throw notFound('Report');
    await notify(db, app.student_id, `${req.user.full_name} reviewed your week ${row.week_no} report`, `/applications/${app.id}`);
  });
  res.json({ ok: true });
});
