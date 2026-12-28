import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { admin, apply, client, faculty, move, pool, post, recruiter, resetDatabase, student } from './helpers.js';

let boss;
before(async () => { await resetDatabase(); boss = await admin(); });
after(() => pool.end());

const ok = async (promise, status = 200) => { const r = await promise; assert.equal(r.status, status, JSON.stringify(r.body)); return r.body; };

test('reading notifications clears only your own', async () => {
  const [r, s, other] = [await recruiter(), await student(), await student()];
  const job = await post(r, { openings: 2 });
  for (const who of [s, other]) await ok(move(r, await apply(who, job), 'shortlisted'));
  assert.equal((await ok(s.get('/notifications'))).unread, 1);
  await ok(s.post('/notifications/read'), 204);
  assert.equal((await ok(s.get('/notifications'))).unread, 0);
  assert.equal((await ok(other.get('/notifications'))).unread, 1);
  assert.equal((await client().get('/notifications')).status, 401);
});

test('faculty see their own department, with the internship that counts', async () => {
  const [r, s] = [await recruiter(), await student()];
  const elsewhere = await student({ department: 2 });
  const f = await faculty(boss);
  const a = await apply(s, await post(r));
  await apply(s, await post(r, { title: 'Second choice' }));
  for (const [who, to] of [[r, 'shortlisted'], [r, 'offered'], [s, 'accepted']]) await ok(move(who, a, to));
  const { students } = await ok(f.get('/faculty/students'));
  const row = students.find((x) => x.id === s.user.id);
  assert.deepEqual([row.title, row.status, row.applications], ['Backend intern', 'accepted', 2]);
  assert.ok(!students.some((x) => x.id === elsewhere.user.id));
  assert.equal((await s.get('/faculty/students')).status, 403);
});

test('a certificate can be checked by anyone, in any letter case, and shows nothing private', async () => {
  const [r, s, f] = [await recruiter(), await student(), await faculty(boss)];
  const a = await apply(s, await post(r));
  for (const [who, to] of [[r, 'shortlisted'], [r, 'offered'], [s, 'accepted'], [f, 'approved']]) await ok(move(who, a, to));
  const { application } = await ok(s.get(`/applications/${a.id}`));
  const { certificate } = await ok(client().get(`/certificates/${application.noc_code.toLowerCase()}`));
  assert.equal(certificate.student, s.user.full_name);
  for (const key of ['email', 'cgpa', 'student_id']) assert.ok(!(key in certificate), key);
  assert.equal((await client().get('/certificates/NOC-0000000000')).status, 404);
});

test('an unknown address says so in JSON', async () => {
  const res = await client().get('/nothing-here');
  assert.equal(res.status, 404);
  assert.equal(res.body.error, 'Page not found.');
});
