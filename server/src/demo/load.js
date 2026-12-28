/** Replaces everything in the database with made-up data. Callers decide whether that is allowed. */
import { existsSync, readFileSync } from 'node:fs';
import bcrypt from 'bcryptjs';
import { one, pool, query } from '../config/db.js';
import { setSkills } from '../services/internships.js';
import { moveApplication } from '../services/workflow.js';
import { simplePdf } from '../utils/simple-pdf.js';
import * as data from './data.js';

export async function loadDemo() {
  await query(`truncate departments, users, students, companies, recruiters, faculty, student_skills, resumes, internships,
    internship_skills, saved_internships, applications, application_events, certificates, progress_reports, notifications, audit_log restart identity cascade`);

  const hash = await bcrypt.hash(process.env.DEMO_PASSWORD || 'demo-password-2026', 10);
  const addUser = async (email, name, role, daysAgo) => (await one(
    "insert into users (email, password_hash, full_name, role, created_at) values ($1, $2, $3, $4, now() - $5 * interval '1 day') returning *",
    [email, hash, name, role, daysAgo]));
  const slug = (s) => s.toLowerCase().replace(/^(dr|prof)\. /, '').replace(/[^a-z]+/g, '.');
  const demo = (role) => `${role}@demo.internhub.example`;

  const dept = {};
  for (const [code, name] of data.departments) dept[code] = (await one('insert into departments (code, name) values ($1, $2) returning id', [code, name])).id;

  const admin = await addUser(demo('admin'), 'Rekha Pillai', 'admin', 120);

  const staff = {};
  for (const [i, [name, code, designation]] of data.faculty.entries()) {
    const user = await addUser(i === 0 ? demo('faculty') : `${slug(name)}@college.example`, name, 'faculty', 118);
    await query('insert into faculty (user_id, department_id, designation) values ($1, $2, $3)', [user.id, dept[code], designation]);
    staff[code] = { ...user, department_id: dept[code] };
  }

  const RECRUITERS = ['Nandini Kale', 'Harish Gowda', 'Pooja Wankhede', 'Srinivas Reddy', 'Zoya Merchant', 'Amol Sathaye', 'Dhruv Trivedi', 'Suresh Ghatak', 'Rakesh Verma', 'Divya Raman'];
  const company = {};
  for (const [i, c] of data.companies.entries()) {
    const status = c.status ?? 'verified';
    const { id } = await one(
      `insert into companies (name, industry, city, website, about, status, decided_by, decided_at, created_at)
       values ($1, $2, $3, $4, $5, $6::company_status, $7, case when $6::company_status = 'verified' then now() - interval '85 days' end, now() - $8 * interval '1 day') returning id`,
      [c.name, c.industry, c.city, `https://${c.key}.example`, c.about, status, status === 'verified' ? admin.id : null, status === 'pending' ? i - 6 : 90]);
    const user = await addUser(i === 0 ? demo('recruiter') : `${slug(RECRUITERS[i])}@${c.key}.example`, RECRUITERS[i], 'recruiter', status === 'pending' ? i - 6 : 90);
    await query('insert into recruiters (user_id, company_id, designation) values ($1, $2, $3)', [user.id, id, 'Talent lead']);
    const logo = new URL(`./logos/${c.key}.png`, import.meta.url);
    if (existsSync(logo)) await query("update companies set logo = $2, logo_type = 'image/png', logo_at = now() where id = $1", [id, readFileSync(logo)]);
    await query('update companies set founded = $2, team_size = $3 where id = $1', [id, c.founded ?? null, c.team ?? null]);
    company[c.key] = { id, recruiter: { ...user, company_id: id } };
    if (status === 'verified') await query("insert into audit_log (actor_id, action, entity, entity_id, detail, created_at) values ($1, 'Verified company', 'company', $2, $3, now() - interval '85 days')", [admin.id, id, c.name]);
  }

  const internship = {};
  for (const [i, j] of data.internships.entries()) {
    const owner = company[j.company];
    const { id } = await one(
      `insert into internships (company_id, posted_by, title, description, city, mode, stipend_monthly, duration_weeks, openings, min_cgpa, starts_on, apply_by, status, created_at, field)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, current_date + $11::int + 21, current_date + $11::int, $12, now() - $13 * interval '1 day', $14) returning id`,
      [owner.id, owner.recruiter.id, j.title, j.description, j.city, j.mode, j.stipend, j.weeks, j.openings, j.minCgpa, j.closesIn, j.status, j.closesIn < 0 ? 75 : (i * 7) % 26 + 1, j.field]);
    await setSkills(pool, 'internship_skills', 'internship_id', id, j.required, true);
    await setSkills(pool, 'internship_skills', 'internship_id', id, j.optional, false);
    internship[j.title] = { id, recruiter: owner.recruiter };
  }

  const student = {};
  for (const [i, [first, last, code, year, cgpa, skills, headline, city, mode]] of data.students.entries()) {
    const name = `${first} ${last}`;
    const user = await addUser(i === 0 ? demo('student') : `${slug(name)}@college.example`, name, 'student', 100 - i);
    await query(
      `insert into students (user_id, department_id, roll_no, grad_year, cgpa, headline, preferred_mode, preferred_city, discoverable) values ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [user.id, dept[code], `${code}${String(year).slice(2)}${String(101 + i)}`, year, cgpa, headline, mode, city, i % 3 !== 2]);
    await setSkills(pool, 'student_skills', 'student_id', user.id, skills);
    const pdf = simplePdf([name, headline, `${data.departments.find((d) => d[0] === code)[1]}, class of ${year}. CGPA ${cgpa}`, '', 'Skills', skills.join(', '), '',
      'Projects', `Built a semester project with ${skills.slice(0, 3).join(', ')} and presented it at the department open day.`, '', 'Sample document created for the InternHub demo.']);
    await query('insert into resumes (student_id, filename, size_bytes, content, extracted_text) values ($1, $2, $3, $4, $5)',
      [user.id, `${first}_${last}_Resume.pdf`, pdf.length, pdf, `${name} ${headline} ${skills.join(' ')} semester project`]);
    student[first] = { ...user, department_id: dept[code] };
  }

  // Move each application through the real workflow, then spread its history over the past weeks.
  const ACTOR = { accepted: 'student', withdrawn: 'student', approved: 'faculty', declined: 'faculty', completed: 'faculty' };
  for (const [first, title, days, steps] of data.applications) {
    const who = student[first];
    const job = internship[title];
    const code = data.students.find((s) => s[0] === first)[2];
    const { id } = await one('insert into applications (internship_id, student_id, cover_note) values ($1, $2, $3) returning id',
      [job.id, who.id, `I would like to work on this because it is close to what I have been building this year. My résumé has the details, and I can start on the date you listed.`]);
    await query("insert into application_events (application_id, actor_id, to_status) values ($1, $2, 'applied')", [id, who.id]);
    await query('insert into notifications (user_id, title, link) values ($1, $2, $3)', [job.recruiter.id, `${who.full_name} applied for ${title}`, `/applications/${id}`]);
    for (const step of steps) {
      const actor = { student: who, faculty: staff[code] }[ACTOR[step]] ?? job.recruiter;
      await moveApplication(actor, id, step, step === 'rejected' ? 'Good sketches. We needed someone with more research experience this time.' : '');
    }
    for (const [week, hours, summary, feedback] of data.reports[first] && steps.includes('approved') ? data.reports[first] : []) {
      await query(`insert into progress_reports (application_id, week_no, hours, summary, feedback, reviewed_by, reviewed_at) values ($1, $2, $3, $4, $5, $6, case when $5::text is not null then now() end)`,
        [id, week, hours, summary, feedback, feedback ? staff[code].id : null]);
    }
    const span = days / (steps.length + 1);
    await query(`with n as (select id, row_number() over (order by id) - 1 as k from application_events where application_id = $1)
      update application_events e set created_at = now() - ($2::numeric - n.k * $3::numeric) * interval '1 day' from n where n.id = e.id`, [id, days, span]);
    await query(`update applications set created_at = now() - $2 * interval '1 day', updated_at = (select max(created_at) from application_events where application_id = $1) where id = $1`, [id, days]);
    await query('update certificates set issued_at = (select updated_at from applications where id = $1) where application_id = $1', [id]);
    await query(`with n as (select id, row_number() over (order by id) as k from notifications where link = $1)
      update notifications x set created_at = now() - greatest(0.05, $2::numeric - (n.k - 1) * $3::numeric) * interval '1 day', read_at = case when $2::numeric - (n.k - 1) * $3::numeric > 6 then now() end from n where n.id = x.id`, [`/applications/${id}`, days, span]);
  }
  for (const [first, title, days, hour, minutes, mode, place, note, reply, replyNote] of data.interviews) {
    const job = internship[title];
    await query(`insert into interviews (application_id, scheduled_by, starts_at, minutes, mode, place, note, reply, reply_note, created_at)
      select a.id, $3, ((now() at time zone 'Asia/Kolkata')::date + $4::int + make_time($5, 0, 0)) at time zone 'Asia/Kolkata', $6, $7, $8, $9, $10, $11, a.updated_at
        from applications a where a.internship_id = $1 and a.student_id = $2`,
    [job.id, student[first].id, job.recruiter.id, days, hour, minutes, mode, place, note, reply, replyNote]);
  }
  await query(`update audit_log l set created_at = a.updated_at from applications a where l.entity = 'application' and l.entity_id = a.id`);
  await query('insert into saved_internships (student_id, internship_id) values ($1, $2)', [student.Ananya.id, internship['Full-stack intern'].id]);
  return `Loaded ${data.students.length} students, ${data.companies.length} companies, ${data.internships.length} internships and ${data.applications.length} applications.`;
}
