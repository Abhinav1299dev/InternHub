import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { PASSWORD, admin, apply, client, faculty, move, one, pool, post, recruiter, resetDatabase, student } from './helpers.js';
import { toCsv } from '../src/utils/csv.js';

let boss;
before(async () => { await resetDatabase(); boss = await admin(); });
after(() => pool.end());

const ok = async (promise, status = 200) => { const r = await promise; assert.equal(r.status, status, JSON.stringify(r.body)); return r.body; };

test('CSV cells are quoted, and never run as formulas', () => {
  const file = toCsv({ a: 'Name', b: 'Note' }, [
    { a: 'Rao, Asha', b: 'said "yes"' }, { a: '=HYPERLINK("http://x")', b: null }, { a: 'आशा', b: -5 },
  ]);
  assert.equal(file, '\uFEFFName,Note\r\n"Rao, Asha","said ""yes"""\r\n"\'=HYPERLINK(""http://x"")",\r\nआशा,-5\r\n');
});

test('the placement export lists students with an NOC and nobody else', async () => {
  const [r, s, f, other] = [await recruiter(), await student(), await faculty(boss), await student()];
  const job = await post(r, { openings: 2 });
  await apply(other, job);
  const a = await apply(s, job);
  for (const [who, to] of [[r, 'shortlisted'], [r, 'offered'], [s, 'accepted'], [f, 'approved']]) await ok(move(who, a, to));
  const res = await boss.get('/admin/placements.csv');
  assert.match(res.headers['content-type'], /text\/csv/);
  assert.match(res.headers['content-disposition'], /placements\.csv/);
  const [heading, first, ...rest] = res.text.trim().split('\r\n');
  assert.match(heading, /Student,Roll number,Department/);
  assert.match(first, new RegExp(`${s.user.full_name},.*Computer Science,2027,Backend intern,.*20000,.*Approved,NOC-`));
  assert.deepEqual(rest, []);
  for (const c of [r, s, f]) assert.equal((await c.get('/admin/placements.csv')).status, 403);
});

test('the placement office can set a new password for someone who forgot theirs', async () => {
  const s = await student();
  const { email } = await one('select email from users where id = $1', [s.user.id]);
  const set = (c, userId, password) => c.post(`/admin/users/${userId}/password`, { password });
  assert.equal((await set(boss, s.user.id, 'short')).status, 400);
  await ok(set(boss, s.user.id, 'a-new-password-2027'));
  assert.equal((await s.get('/users/profile')).status, 401, 'open sessions end');
  assert.equal((await client().post('/auth/login', { email, password: PASSWORD })).status, 401);
  await ok(client().post('/auth/login', { email, password: 'a-new-password-2027' }));

  const other = await admin();
  assert.equal((await set(boss, other.user.id, 'a-new-password-2027')).status, 409, 'one admin cannot take over another');
  assert.equal((await set(boss, 999999, 'a-new-password-2027')).status, 404);
  assert.equal((await set(await faculty(boss), s.user.id, 'a-new-password-2027')).status, 403);
  const [entry] = (await ok(boss.get('/admin/audit'))).entries.filter((e) => e.action === 'Set a new password');
  assert.ok(!JSON.stringify(entry).includes('a-new-password'), 'the log never holds the password');
});
