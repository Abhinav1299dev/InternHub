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
