import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import request from 'supertest';
import { PASSWORD, admin, app, client, pool, recruiter, resetDatabase, student } from './helpers.js';

before(resetDatabase);
after(() => pool.end());

test('nobody can register as faculty or admin', async () => {
  for (const role of ['faculty', 'admin']) {
    const res = await client().post('/auth/register', { role, email: 'x@y.example', password: PASSWORD, full_name: 'Someone' });
    assert.equal(res.status, 400);
  }
});

test('registration names every field that needs fixing', async () => {
  const res = await client().post('/auth/register', { role: 'student', email: 'nope', password: 'short', full_name: '' });
  assert.equal(res.status, 400);
  for (const field of ['email', 'password', 'full_name', 'department_id', 'roll_no']) assert.ok(res.body.fields[field], field);
});

test('the session cookie is httpOnly and the password hash never leaves the server', async () => {
  const s = await student();
  const res = await client().post('/auth/login', { email: s.user.email.toUpperCase(), password: PASSWORD });
  assert.equal(res.status, 200);
  assert.match(res.headers['set-cookie'][0], /HttpOnly; SameSite=Lax/);
  assert.ok(!JSON.stringify(res.body).includes('password'));
});

test('a wrong password and an unknown email give the same answer', async () => {
  const s = await student();
  const a = await client().post('/auth/login', { email: s.user.email, password: 'wrong-password' });
  const b = await client().post('/auth/login', { email: 'nobody@college.example', password: 'wrong-password' });
  assert.equal(a.status, 401);
  assert.deepEqual([a.status, a.body], [b.status, b.body]);
});

test('requests without the app header are refused, which blocks cross-site forms', async () => {
  const res = await request(app).post('/api/auth/login').send({ email: 'a@b.example', password: PASSWORD });
  assert.equal(res.status, 403);
});

test('a forged session is ignored', async () => {
  const res = await request(app).get('/api/users/profile').set('Cookie', 'internhub_session=eyJhbGciOiJub25lIn0.eyJzdWIiOiIxIiwidHYiOjB9.');
  assert.equal(res.status, 401);
});

test('suspending an account ends its session at once', async () => {
  const [s, boss] = [await student(), await admin()];
  assert.equal((await s.get('/users/profile')).status, 200);
  assert.equal((await boss.post(`/admin/users/${s.user.id}/status`, { status: 'suspended' })).status, 200);
  assert.equal((await s.get('/users/profile')).status, 401);
  assert.equal((await client().post('/auth/login', { email: s.user.email, password: PASSWORD })).status, 401);
});

test('changing a password signs out other devices but not this one', async () => {
  const s = await student();
  const other = client();
  await other.post('/auth/login', { email: s.user.email, password: PASSWORD });
  assert.equal((await s.post('/auth/password', { current: PASSWORD, next: 'a-different-password' })).status, 204);
  assert.equal((await s.get('/users/profile')).status, 200);
  assert.equal((await other.get('/users/profile')).status, 401);
});

test('admin pages are closed to every other role', async () => {
  for (const c of [client(), await student(), await recruiter()]) {
    for (const path of ['/admin/overview', '/admin/users', '/admin/companies', '/admin/audit']) {
      assert.ok([401, 403].includes((await c.get(path)).status), path);
    }
  }
});

test('demo login does not exist unless it is switched on', async () => {
  assert.equal((await client().post('/auth/demo', { role: 'admin' })).status, 404);
});
