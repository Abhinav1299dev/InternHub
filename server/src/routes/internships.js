import { Router } from 'express';
import { z } from 'zod';
import { many, one, query, transaction } from '../config/db.js';
import { requireRole } from '../middleware/auth.js';
import { audit, notify } from '../services/activity.js';
import { INTERNSHIP, LISTED, openIdf, setSkills } from '../services/internships.js';
import { scoreMatch } from '../services/matching.js';
import { SKILL_NAMES } from '../services/skills.js';
import { studentsForMatching } from '../services/students.js';
import { conflict, forbidden, notFound } from '../utils/errors.js';
import { validate } from '../utils/validate.js';

const PAGE = 10;
const id = z.coerce.number().int().positive().max(2147483647);
const blank = (schema) => z.preprocess((v) => (v === '' ? undefined : v), schema.optional());
const FIELDS = ['software', 'data', 'electronics', 'mechanical', 'design', 'business'];
/** "pune,mumbai" as a list, so a filter can hold several choices. */
const list = (item) => z.preprocess((v) => (typeof v === 'string' ? v.split(',').map((x) => x.trim()).filter(Boolean) : []), z.array(item).max(12));
const filters = z.object({
  q: z.string().trim().max(100).default(''),
  city: list(z.string().max(60)),
  field: list(z.enum(FIELDS)),
  mode: list(z.enum(['onsite', 'hybrid', 'remote'])),
  stipend: blank(z.coerce.number().int().min(0).max(1_000_000)),
  weeks: blank(z.coerce.number().int().min(1).max(52)),
  sort: z.enum(['newest', 'stipend', 'closing']).catch('newest'),
  page: z.coerce.number().int().min(1).max(1000).catch(1),
});
const day = z.iso.date('Choose a date.');
const body = z.object({
  title: z.string().trim().min(4, 'Write a clear title.').max(120),
  description: z.string().trim().min(80, 'Write at least 80 characters about the work.').max(6000),
  field: z.enum(FIELDS, 'Choose a field.'),
  city: z.string().trim().min(2, 'Enter a city.').max(60),
  mode: z.enum(['onsite', 'hybrid', 'remote'], 'Choose how the intern will work.'),
  // An empty box must not quietly become an unpaid internship.
  stipend_monthly: z.preprocess((v) => (v === '' ? undefined : v), z.coerce.number('Enter the stipend, or 0 if it is unpaid.').int().min(0).max(1_000_000)),
  duration_weeks: z.coerce.number('Enter a number.').int().min(2, 'Between 2 and 52 weeks.').max(52, 'Between 2 and 52 weeks.'),
  openings: z.coerce.number('Enter a number.').int().min(1, 'At least 1.').max(500),
  min_cgpa: z.coerce.number('Enter a number.').min(0).max(10, 'Between 0 and 10.').default(0),
  starts_on: day,
  apply_by: day,
  required: z.array(z.enum(SKILL_NAMES)).min(1, 'Choose at least one skill.').max(10, 'Choose up to 10.'),
  optional: z.array(z.enum(SKILL_NAMES)).max(10, 'Choose up to 10.').default([]),
  status: z.enum(['draft', 'open', 'closed']).default('draft'),
}).refine((v) => v.apply_by <= v.starts_on, { path: ['apply_by'], message: 'The deadline must be on or before the start date.' })
  .refine((v) => v.status !== 'open' || v.apply_by >= new Date().toISOString().slice(0, 10), { path: ['apply_by'], message: 'Choose a deadline that has not passed.' });

const ORDER = { newest: 'i.created_at desc, i.id desc', stipend: 'i.stipend_monthly desc, i.id desc', closing: 'i.apply_by, i.id' };
const like = (v) => `%${v.replace(/[\\%_]/g, '\\$&')}%`;

async function matcherFor(user) {
  if (user?.role !== 'student') return null;
  const [[student], idf] = await Promise.all([studentsForMatching('s.user_id = $1', [user.id]), openIdf()]);
  return (job) => scoreMatch(student, job, idf);
}

async function savedBy(user) {
  if (user?.role !== 'student') return null;
  return new Set((await many('select internship_id from saved_internships where student_id = $1', [user.id])).map((r) => r.internship_id));
}

/** Load an internship the signed-in recruiter's company owns, or fail as if it did not exist. */
async function owned(req, db) {
  const row = await one('select * from internships where id = $1 and company_id = $2', [validate(id, req.params.id), req.user.company_id], db);
  if (!row) throw notFound('Internship');
  return row;
}

async function mustBeVerified(companyId) {
  const company = await one('select status from companies where id = $1', [companyId]);
  if (company.status !== 'verified') throw forbidden('Your company must be verified before you can publish. You can save this as a draft.');
}

export const internships = Router();

/** The where clause for a search. Leaving one filter out gives the counts shown beside its choices. */
function search(f, without) {
  const where = [LISTED];
  const params = [];
  const add = (sql, ...values) => where.push(sql.replace(/\?/g, () => `$${params.push(values.shift())}`));
  if (f.q) {
    add(`(i.search @@ websearch_to_tsquery('english', ?) or i.title ilike ? or c.name ilike ? or exists (
      select 1 from internship_skills x join skills k on k.id = x.skill_id where x.internship_id = i.id and k.name ilike ?))`,
    f.q, like(f.q), like(f.q), like(f.q));
  }
  if (f.city.length && without !== 'city') add('i.city ilike any(?::text[])', f.city.map(like));
  if (f.field.length && without !== 'field') add('i.field = any(?::text[])', f.field);
  if (f.mode.length && without !== 'mode') add('i.mode::text = any(?::text[])', f.mode);
  if (f.stipend) add('i.stipend_monthly >= ?', f.stipend);
  if (f.weeks) add('i.duration_weeks <= ?', f.weeks);
  return [`from internships i join companies c on c.id = i.company_id where ${where.join(' and ')}`, params];
}

const facet = (f, column) => {
  const [from, params] = search(f, column);
  return many(`select i.${column} as value, count(*) as count ${from} group by 1 order by 2 desc, 1`, params);
};

internships.get('/', async (req, res) => {
  const f = validate(filters, req.query);
  const [from, params] = search(f);
  const [{ total }, rows, match, saved, field, city, mode] = await Promise.all([
    one(`select count(*) as total ${from}`, params),
    many(`${INTERNSHIP} ${from.slice(from.indexOf('where'))} order by ${ORDER[f.sort]} limit ${PAGE} offset ${(f.page - 1) * PAGE}`, params),
    matcherFor(req.user),
    savedBy(req.user),
    facet(f, 'field'), facet(f, 'city'), facet(f, 'mode'),
  ]);
  res.json({
    total, page: f.page, pages: Math.max(1, Math.ceil(total / PAGE)), counts: { field, city, mode },
    internships: rows.map((r) => ({ ...r, match: match?.(r), saved: saved?.has(r.id) })),
  });
});

internships.get('/recommended', requireRole('student'), async (req, res) => {
  const [rows, match, saved] = await Promise.all([
    many(`${INTERNSHIP} where ${LISTED} and not exists (select 1 from applications a where a.internship_id = i.id and a.student_id = $1)`, [req.user.id]),
    matcherFor(req.user),
    savedBy(req.user),
  ]);
  const ranked = rows.map((r) => ({ ...r, match: match(r), saved: saved.has(r.id) })).filter((r) => r.match.eligible && r.match.parts.required > 0)
    .sort((a, b) => b.match.score - a.match.score || a.apply_by.localeCompare(b.apply_by));
  res.json({ internships: ranked.slice(0, 6) });
});

internships.get('/saved', requireRole('student'), async (req, res) => {
  const [rows, match] = await Promise.all([
    many(`${INTERNSHIP} join saved_internships v on v.internship_id = i.id where v.student_id = $1 order by v.saved_at desc`, [req.user.id]),
    matcherFor(req.user),
  ]);
  res.json({ internships: rows.map((r) => ({ ...r, match: match(r), saved: true })) });
});

internships.get('/mine', requireRole('recruiter'), async (req, res) => {
  res.json({
    internships: await many(
      `select m.*, (select count(*) from applications a where a.internship_id = m.id and a.status <> 'withdrawn') as applicants,
              (select count(*) from applications a where a.internship_id = m.id and a.status = 'applied') as unread,
              (select count(*) from applications a where a.internship_id = m.id and a.status in ('offered','accepted','approved','completed')) as filled
         from (${INTERNSHIP} where i.company_id = $1) m order by m.created_at desc, m.id desc`, [req.user.company_id]),
  });
});

internships.get('/:id', async (req, res) => {
  const row = await one(`${INTERNSHIP} where i.id = $1`, [validate(id, req.params.id)]);
  if (!row) throw notFound('Internship');
  const user = req.user;
  const extra = user?.role === 'student'
    ? await one(`select (select json_build_object('id', id, 'status', status) from applications where internship_id = $1 and student_id = $2) as application,
                        exists (select 1 from saved_internships where internship_id = $1 and student_id = $2) as saved`, [row.id, user.id])
    : {};
  const listed = row.status === 'open' && row.company_status === 'verified' && row.apply_by >= (await one('select current_date as d')).d;
  const insider = user && (user.role === 'admin' || user.company_id === row.company_id || extra.application);
  if (!listed && !insider) throw notFound('Internship');
  const match = await matcherFor(user);
  res.json({ internship: { ...row, ...extra, open: listed, match: match?.(row) } });
});

async function save(db, internshipId, input) {
  await db.query('delete from internship_skills where internship_id = $1', [internshipId]);
  await setSkills(db, 'internship_skills', 'internship_id', internshipId, input.required, true);
  await setSkills(db, 'internship_skills', 'internship_id', internshipId, input.optional.filter((s) => !input.required.includes(s)), false);
}

internships.post('/', requireRole('recruiter'), async (req, res) => {
  const v = validate(body, req.body);
  if (v.status === 'open') await mustBeVerified(req.user.company_id);
  const newId = await transaction(async (db) => {
    const row = await one(
      `insert into internships (company_id, posted_by, title, description, city, mode, stipend_monthly, duration_weeks, openings, min_cgpa, starts_on, apply_by, status, field)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14) returning id`,
      [req.user.company_id, req.user.id, v.title, v.description, v.city, v.mode, v.stipend_monthly, v.duration_weeks, v.openings, v.min_cgpa, v.starts_on, v.apply_by, v.status, v.field], db);
    await save(db, row.id, v);
    if (v.status === 'open') await audit(db, req.user.id, 'Published internship', 'internship', row.id, v.title);
    return row.id;
  });
  res.status(201).json({ internship: await one(`${INTERNSHIP} where i.id = $1`, [newId]) });
});

internships.put('/:id', requireRole('recruiter'), async (req, res) => {
  const v = validate(body, req.body);
  if (v.status === 'open') await mustBeVerified(req.user.company_id);
  const row = await transaction(async (db) => {
    const current = await owned(req, db);
    await db.query(
      `update internships set title = $2, description = $3, city = $4, mode = $5, stipend_monthly = $6, duration_weeks = $7, openings = $8,
              min_cgpa = $9, starts_on = $10, apply_by = $11, status = $12, field = $13, updated_at = now() where id = $1`,
      [current.id, v.title, v.description, v.city, v.mode, v.stipend_monthly, v.duration_weeks, v.openings, v.min_cgpa, v.starts_on, v.apply_by, v.status, v.field]);
    await save(db, current.id, v);
    if (current.status !== v.status) await audit(db, req.user.id, `Set internship to ${v.status}`, 'internship', current.id, v.title);
    return current;
  });
  res.json({ internship: await one(`${INTERNSHIP} where i.id = $1`, [row.id]) });
});

internships.delete('/:id', requireRole('recruiter'), async (req, res) => {
  await transaction(async (db) => {
    const row = await owned(req, db);
    if (await one('select 1 from applications where internship_id = $1 limit 1', [row.id], db)) {
      throw conflict('Students have applied to this internship, so it cannot be deleted. Close it instead.');
    }
    await db.query('delete from internships where id = $1', [row.id]);
    await audit(db, req.user.id, 'Deleted internship', 'internship', row.id, row.title);
  });
  res.status(204).end();
});

internships.put('/:id/save', requireRole('student'), async (req, res) => {
  const row = await one(`select i.id from internships i join companies c on c.id = i.company_id where i.id = $1 and ${LISTED}`, [validate(id, req.params.id)]);
  if (!row) throw notFound('Internship');
  await query('insert into saved_internships (student_id, internship_id) values ($1, $2) on conflict do nothing', [req.user.id, row.id]);
  res.status(204).end();
});

internships.delete('/:id/save', requireRole('student'), async (req, res) => {
  await query('delete from saved_internships where student_id = $1 and internship_id = $2', [req.user.id, validate(id, req.params.id)]);
  res.status(204).end();
});

/** Students who fit but have not applied. Only those who opted in, and never their contact details. */
internships.get('/:id/suggestions', requireRole('recruiter'), async (req, res) => {
  const { id: jobId } = await owned(req);
  const job = await one(`${INTERNSHIP} where i.id = $1`, [jobId]);
  const [students, idf] = await Promise.all([
    studentsForMatching(`s.discoverable and u.status = 'active' and not exists (
      select 1 from applications a where a.student_id = s.user_id and (a.internship_id = $1 or a.status in ('accepted', 'approved')))`, [jobId]),
    openIdf(),
  ]);
  const ranked = students.map((s) => ({
    id: s.user_id, full_name: s.full_name, department: s.department, grad_year: s.grad_year, headline: s.headline, match: scoreMatch(s, job, idf),
  })).filter((s) => s.match.eligible && s.match.score >= 50).sort((a, b) => b.match.score - a.match.score);
  res.json({ students: ranked.slice(0, 8) });
});

internships.post('/:id/invite', requireRole('recruiter'), async (req, res) => {
  const job = await owned(req);
  const { student_id } = validate(z.object({ student_id: id }), req.body);
  if (job.status !== 'open') throw conflict('Publish this internship before inviting students.');
  const student = await one('select user_id from students where user_id = $1 and discoverable', [student_id]);
  if (!student) throw notFound('Student');
  const link = `/internships/${job.id}`;
  if (await one("select 1 from notifications where user_id = $1 and link = $2 and title like '%invited you%'", [student_id, link])) {
    throw conflict('You have already invited this student.');
  }
  const { name } = await one('select name from companies where id = $1', [req.user.company_id]);
  await notify({ query }, student_id, `${name} invited you to apply for ${job.title}`, link);
  res.status(204).end();
});
