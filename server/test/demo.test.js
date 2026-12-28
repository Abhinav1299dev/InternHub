import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

process.env.DEMO_MODE = 'true';
process.env.CRON_SECRET = 'nightly-reset-secret';
const { PASSWORD, client, one, pool, resetDatabase, upload } = await import('./helpers.js');
const { loadDemo } = await import('../src/demo/load.js');
const { interviews: demoInterviews } = await import('../src/demo/data.js');

before(async () => { await resetDatabase(); await loadDemo(); });
after(() => pool.end());

const enter = async (role) => {
  const c = client();
  assert.equal((await c.post('/auth/demo', { role })).status, 200);
  return c;
};
const signUp = (c, email) => c.post('/auth/register', { role: 'student', email, password: PASSWORD, full_name: 'New Student', department_id: 1, roll_no: 'DEMO1', grad_year: 2027 });

test('the demo student and company both have an interview coming up', async () => {
  for (const role of ['student', 'recruiter']) {
    const { interviews } = (await (await enter(role)).get('/interviews')).body;
    assert.ok(interviews.length, role);
  }
  const { made } = await one('select count(*) as made from interviews');
  assert.equal(made, demoInterviews.length, 'every sample interview belongs to an application');
});

test('a demo refuses real email addresses', async () => {
  const res = await signUp(client(), 'someone@mail.com');
  assert.equal(res.status, 400);
  assert.ok(res.body.fields.email);
});

test('a demo keeps the skills from a résumé but not the file', async () => {
  const c = await enter('student');
  const { simplePdf } = await import('../src/utils/simple-pdf.js');
  const res = await upload(c, simplePdf(['Private Person', '+91 00000 00000', 'I build things with React and PostgreSQL every day.']), 'Private_Person.pdf');
  assert.equal(res.status, 201);
  assert.ok(res.body.found.includes('React'));
  const saved = await one("select r.* from resumes r join users u on u.id = r.student_id where u.email = 'student@demo.internhub.example'");
  assert.equal(saved.filename, 'Sample_Resume.pdf');
  assert.doesNotMatch(saved.content.toString('latin1') + saved.extracted_text, /Private|00000 00000/);
});

test('visitors cannot lock others out of the demo accounts', async () => {
  const c = await enter('admin');
  const { id } = await one("select id from users where email = 'student@demo.internhub.example'");
  assert.equal((await c.post(`/admin/users/${id}/status`, { status: 'suspended' })).status, 409);
});

test('only the scheduler can reset the demo, and old sessions do not carry over to new accounts', async () => {
  const visitor = client();
  assert.equal((await signUp(visitor, 'visitor@college.example')).status, 201);
  assert.equal((await visitor.get('/demo/reset')).status, 404);
  assert.equal((await visitor.get('/demo/reset').set('authorization', 'Bearer wrong')).status, 404);
  assert.equal((await visitor.get('/demo/reset').set('authorization', 'Bearer nightly-reset-secret')).status, 200);
  assert.equal(await one("select 1 from users where email = 'visitor@college.example'"), null);
  // Whoever signs up next gets the same id. The first visitor must not become them.
  assert.equal((await signUp(client(), 'second@college.example')).status, 201);
  await pool.query("update users set created_at = now() + interval '5 minutes' where email = 'second@college.example'");
  assert.equal((await visitor.get('/auth/me')).body.user, null);
});
