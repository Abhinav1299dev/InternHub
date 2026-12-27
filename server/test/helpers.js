import request from 'supertest';

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? 'postgresql://internhub:internhub@localhost:5432/internhub_test';
process.env.JWT_SECRET = 'test-secret-that-is-long-enough-to-pass';
if (!/test/.test(new URL(process.env.DATABASE_URL).pathname)) throw new Error('Tests wipe the database, so its name must contain "test".');

const { createApp } = await import('../src/app.js');
const { migrate } = await import('../src/config/migrate.js');
export const { pool, query, one } = await import('../src/config/db.js');
const { simplePdf } = await import('../src/utils/simple-pdf.js');

export const app = createApp();
export const PASSWORD = 'correct-horse-battery';
const day = (n) => new Date(Date.now() + n * 86400_000).toISOString().slice(0, 10);

export async function resetDatabase() {
  await migrate();
  await query('truncate departments, users, companies, internships, notifications, audit_log restart identity cascade');
  await query("insert into departments (code, name) values ('CSE', 'Computer Science'), ('ECE', 'Electronics')");
}

/** A client that keeps its cookies and sends the header the website sends. */
export function client() {
  const agent = request.agent(app);
  const send = (method) => (path, body) => {
    const r = agent[method](`/api${path}`).set('x-internhub', '1');
    return body === undefined ? r : r.send(body);
  };
  return { agent, get: send('get'), post: send('post'), put: send('put'), delete: send('delete') };
}

let n = 0;
const must = (res, status) => {
  if (res.status !== status) throw new Error(`Setup expected ${status}, got ${res.status}: ${JSON.stringify(res.body)}`);
  return res.body;
};

export async function student({ department = 1, cgpa = 8, skills = ['React', 'Node.js'], resume = true, ...extra } = {}) {
  const c = client();
  n += 1;
  const { user } = must(await c.post('/auth/register', {
    role: 'student', email: `s${n}@college.example`, password: PASSWORD, full_name: `Student ${n}`, department_id: department, roll_no: `ROLL${n}`, grad_year: 2027,
  }), 201);
  must(await c.put('/users/profile', { full_name: user.full_name, cgpa, skills, discoverable: false, ...extra }), 200);
  if (resume) must(await upload(c, simplePdf(['Student', 'I build things with React, Node.js and PostgreSQL.'])), 201);
  return Object.assign(c, { user });
}
export const upload = (c, buffer, filename = 'cv.pdf') =>
  c.agent.post('/api/users/resume').set('x-internhub', '1').attach('resume', buffer, { filename, contentType: 'application/pdf' });

export async function admin() {
  const c = client();
  n += 1;
  const { default: bcrypt } = await import('bcryptjs');
  const email = `admin${n}@college.example`;
  await query("insert into users (email, password_hash, full_name, role) values ($1, $2, 'Admin', 'admin')", [email, await bcrypt.hash(PASSWORD, 4)]);
  const { user } = must(await c.post('/auth/login', { email, password: PASSWORD }), 200);
  return Object.assign(c, { user });
}

export async function recruiter({ verified = true } = {}) {
  const c = client();
  n += 1;
  const { user } = must(await c.post('/auth/register', {
    role: 'recruiter', email: `r${n}@firm.example`, password: PASSWORD, full_name: `Recruiter ${n}`,
    company: { name: `Firm ${n}`, industry: 'Software', city: 'Pune', website: 'https://firm.example' },
  }), 201);
  if (verified) await query("update companies set status = 'verified' where id = $1", [user.company_id]);
  return Object.assign(c, { user });
}

export async function faculty(boss, department_id = 1) {
  const c = client();
  n += 1;
  const email = `f${n}@college.example`;
  must(await boss.post('/admin/accounts', { role: 'faculty', email, password: PASSWORD, full_name: `Faculty ${n}`, department_id }), 201);
  const { user } = must(await c.post('/auth/login', { email, password: PASSWORD }), 200);
  return Object.assign(c, { user });
}

export const draft = (over = {}) => ({
  title: 'Backend intern', field: 'software', city: 'Pune', mode: 'hybrid', stipend_monthly: 20000, duration_weeks: 12, openings: 1, min_cgpa: 0,
  description: 'Work on the service that stores battery readings. You will write endpoints, tests and small migrations with a senior engineer.',
  starts_on: day(30), apply_by: day(10), required: ['Node.js', 'PostgreSQL'], optional: ['Docker'], status: 'open', ...over,
});
export const post = async (c, over) => must(await c.post('/internships', draft(over)), 201).internship;
export const apply = async (c, internship) => must(await c.post('/applications', { internship_id: internship.id }), 201).application;
export const move = (c, application, status, note) => c.post(`/applications/${application.id}/status`, { status, note });
export { day, simplePdf };
