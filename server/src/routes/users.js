import { Router } from 'express';
import multer from 'multer';
import { extractText, getDocumentProxy } from 'unpdf';
import { z } from 'zod';
import { env } from '../config/env.js';
import { one, query, transaction } from '../config/db.js';
import { requireRole } from '../middleware/auth.js';
import { LOGO, setSkills } from '../services/internships.js';
import { SKILL_NAMES, findSkills } from '../services/skills.js';
import { badRequest, notFound } from '../utils/errors.js';
import { simplePdf } from '../utils/simple-pdf.js';
import { validate } from '../utils/validate.js';
import { fullName, webAddress } from './auth.js';

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024, files: 1 } });
const optionalText = (max) => z.string().trim().max(max, `Keep this under ${max} characters.`).transform((v) => v || null).nullish();

const studentProfile = z.object({
  full_name: fullName,
  cgpa: z.preprocess((v) => (v === '' ? null : v), z.coerce.number().min(0, 'Between 0 and 10.').max(10, 'Between 0 and 10.').nullable()),
  phone: z.string().trim().regex(/^(\+?[0-9 ()-]{7,20})?$/, 'Enter a valid phone number.').transform((v) => v || null).nullish(),
  headline: optionalText(120),
  bio: optionalText(1500),
  preferred_mode: z.preprocess((v) => v || null, z.enum(['onsite', 'hybrid', 'remote']).nullable()),
  preferred_city: optionalText(60),
  discoverable: z.boolean().default(false),
  skills: z.array(z.enum(SKILL_NAMES)).max(30, 'Choose up to 30 skills.'),
});
const TEAM_SIZES = ['1 to 10', '11 to 50', '51 to 200', '201 to 1,000', 'Over 1,000'];
const recruiterProfile = z.object({
  full_name: fullName, designation: optionalText(80), website: webAddress, city: z.string().trim().min(2).max(60), about: optionalText(1500),
  founded: z.preprocess((v) => (v === '' ? null : v), z.coerce.number('Enter a year.').int().min(1800, 'Enter a year.').max(new Date().getFullYear(), 'Enter a year that has passed.').nullish()),
  team_size: z.preprocess((v) => v || null, z.enum(TEAM_SIZES).nullish()),
});
const facultyProfile = z.object({ full_name: fullName, designation: optionalText(80) });

async function profile(user) {
  const base = { id: user.id, email: user.email, full_name: user.full_name, role: user.role };
  if (user.role === 'student') {
    return {
      ...base,
      ...(await one(
        `select s.roll_no, s.grad_year, s.cgpa, s.phone, s.headline, s.bio, s.preferred_mode, s.preferred_city, s.discoverable, d.name as department,
                coalesce((select json_agg(k.name order by k.name) from student_skills x join skills k on k.id = x.skill_id where x.student_id = s.user_id), '[]') as skills,
                (select json_build_object('filename', filename, 'size_bytes', size_bytes, 'uploaded_at', uploaded_at) from resumes where student_id = s.user_id) as resume
           from students s join departments d on d.id = s.department_id where s.user_id = $1`, [user.id])),
    };
  }
  if (user.role === 'recruiter') {
    return { ...base, ...(await one(`select r.designation, c.id as company_id, ${LOGO} as logo, c.founded, c.team_size, c.name as company, c.industry, c.city, c.website, c.about, c.status as company_status, c.status_note
      from recruiters r join companies c on c.id = r.company_id where r.user_id = $1`, [user.id])) };
  }
  if (user.role === 'faculty') {
    return { ...base, ...(await one('select f.designation, d.name as department from faculty f join departments d on d.id = f.department_id where f.user_id = $1', [user.id])) };
  }
  return base;
}

export const users = Router();
users.use(requireRole());

users.get('/profile', async (req, res) => res.json({ profile: await profile(req.user) }));

users.put('/profile', async (req, res) => {
  const { role, id } = req.user;
  const schema = { student: studentProfile, recruiter: recruiterProfile, faculty: facultyProfile, admin: z.object({ full_name: fullName }) }[role];
  const p = validate(schema, req.body);
  await transaction(async (db) => {
    await db.query('update users set full_name = $2 where id = $1', [id, p.full_name]);
    if (role === 'student') {
      await db.query(
        `update students set cgpa = $2, phone = $3, headline = $4, bio = $5, preferred_mode = $6, preferred_city = $7, discoverable = $8 where user_id = $1`,
        [id, p.cgpa, p.phone, p.headline, p.bio, p.preferred_mode, p.preferred_city, p.discoverable]);
      await db.query('delete from student_skills where student_id = $1', [id]);
      await setSkills(db, 'student_skills', 'student_id', id, p.skills);
    } else if (role === 'recruiter') {
      await db.query('update recruiters set designation = $2 where user_id = $1', [id, p.designation]);
      await db.query('update companies set website = $2, city = $3, about = $4, founded = $5, team_size = $6 where id = $1',
        [req.user.company_id, p.website, p.city, p.about, p.founded ?? null, p.team_size ?? null]);
    } else if (role === 'faculty') {
      await db.query('update faculty set designation = $2 where user_id = $1', [id, p.designation]);
    }
  });
  res.json({ profile: await profile({ ...req.user, full_name: p.full_name }) });
});

/** Stores the PDF and returns the skills found in it. The student decides which ones to keep. */
users.post('/resume', requireRole('student'), upload.single('resume'), async (req, res) => {
  const file = req.file;
  if (!file) throw badRequest('Choose a PDF to upload.');
  // Trust the bytes, not the filename or the type the browser sent.
  if (file.buffer.subarray(0, 5).toString('latin1') !== '%PDF-') throw badRequest('Upload your résumé as a PDF.');
  let text;
  try {
    const pdf = await getDocumentProxy(new Uint8Array(file.buffer));
    if (pdf.numPages > 6) throw badRequest('Keep your résumé to 6 pages or fewer.');
    text = (await extractText(pdf, { mergePages: true })).text.replaceAll('\u0000', '').slice(0, 30_000);
  } catch (err) {
    if (err.status) throw err;
    throw badRequest('This PDF could not be opened. Export it again and retry.');
  }
  const readable = text.trim().length > 40;
  const found = findSkills(text);
  let { buffer: content } = file;
  if (env.DEMO_MODE) {
    // Demo accounts are shared, so nobody's real résumé is kept. A sample with the same skills takes its place.
    text = found.join(' ');
    content = simplePdf([req.user.full_name, '', 'Skills', found.join(', ') || 'None found', '', 'Sample document. This demo does not keep uploaded files.']);
  }
  const filename = env.DEMO_MODE ? 'Sample_Resume.pdf' : file.originalname.replace(/[^\w .()-]/g, '_').slice(-120) || 'resume.pdf';
  await query(
    `insert into resumes (student_id, filename, size_bytes, content, extracted_text) values ($1, $2, $3, $4, $5)
     on conflict (student_id) do update set filename = excluded.filename, size_bytes = excluded.size_bytes,
       content = excluded.content, extracted_text = excluded.extracted_text, uploaded_at = now()`,
    [req.user.id, filename, content.length, content, text]);
  res.status(201).json({ resume: { filename, size_bytes: content.length }, found, readable });
});

users.delete('/resume', requireRole('student'), async (req, res) => {
  await query('delete from resumes where student_id = $1', [req.user.id]);
  res.status(204).end();
});

/** A résumé opens only for its owner, a company they applied to, their own department, and admins. */
users.get('/:id/resume', async (req, res) => {
  const { id: viewer, role, company_id, department_id } = req.user;
  const id = validate(z.coerce.number().int().positive(), req.params.id);
  const file = await one(
    `select r.filename, r.content from resumes r join students s on s.user_id = r.student_id
      where r.student_id = $1 and (
        $2::int = r.student_id or $3 = 'admin'
        or ($3 = 'faculty' and s.department_id = $5)
        or ($3 = 'recruiter' and exists (select 1 from applications a join internships i on i.id = a.internship_id
              where a.student_id = r.student_id and i.company_id = $4 and a.status <> 'withdrawn')))`,
    [id, viewer, role, company_id, department_id]);
  if (!file) throw notFound('Résumé');
  res.set({
    'Content-Type': 'application/pdf',
    'Content-Disposition': `inline; filename="${file.filename}"`,
    'Cache-Control': 'private, no-store',
    'Content-Security-Policy': "default-src 'none'; sandbox",
  });
  res.send(file.content);
});
