import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { admin, apply, client, faculty, move, one, pool, post, query, recruiter, resetDatabase, student } from './helpers.js';
import { calendarEvent } from '../src/utils/ics.js';

let boss;
before(async () => { await resetDatabase(); boss = await admin(); });
after(() => pool.end());

const at = (hours) => new Date(Date.now() + hours * 3600_000).toISOString();
const details = (over = {}) => ({ starts_at: at(48), minutes: 30, mode: 'online', place: 'https://meet.example/abc', note: 'Bring a project to talk about.', ...over });
const ok = async (promise, status = 200) => { const r = await promise; assert.equal(r.status, status, JSON.stringify(r.body)); return r.body; };
const invite = (r, app, over) => r.post(`/applications/${app.id}/interviews`, details(over));
const detail = async (c, app) => (await ok(c.get(`/applications/${app.id}`))).application;

/** A student whose application has been shortlisted. */
async function shortlisted(who) {
  const r = await recruiter();
  const s = who ?? await student();
  const app = await apply(s, await post(r));
  await ok(move(r, app, 'shortlisted'));
  return { r, s, app };
}

test('a company invites a student, changes the time and cancels', async () => {
  const { r, s, app } = await shortlisted();
  const { id } = await ok(invite(r, app), 201);
  let [seen] = (await detail(s, app)).interviews;
  assert.equal(seen.place, 'https://meet.example/abc');
  assert.equal(seen.reply, 'waiting');
  assert.deepEqual((await ok(s.get('/interviews'))).interviews.map((v) => v.id), [id]);
  assert.deepEqual((await ok(r.get('/interviews'))).interviews.map((v) => v.student), [s.user.full_name]);

  await ok(r.put(`/interviews/${id}`, details({ starts_at: at(72), mode: 'phone', place: '020 5550 0100' })));
  await ok(r.post(`/interviews/${id}/cancel`, { reason: 'The interviewer is ill.' }));
  [seen] = (await detail(s, app)).interviews;
  assert.deepEqual([seen.status, seen.cancel_reason, seen.mode], ['cancelled', 'The interviewer is ill.', 'phone']);
  assert.deepEqual((await ok(s.get('/interviews'))).interviews, []);
  assert.equal((await r.post(`/interviews/${id}/cancel`, {})).status, 409);
  const { count } = await one("select count(*) from notifications where user_id = $1 and title like '%interview%'", [s.user.id]);
  assert.equal(count, 3, 'the student hears about the invitation, the change and the cancellation');
});

test('a student cannot be booked twice at the same time, even by two companies at once', async () => {
  const s = await student();
  const [a, b] = [await shortlisted(s), await shortlisted(s)];
  const start = at(100);
  const results = await Promise.all([invite(a.r, a.app, { starts_at: start }), invite(b.r, b.app, { starts_at: start })]);
  assert.deepEqual(results.map((x) => x.status).sort(), [201, 409]);

  const later = (minutes) => new Date(new Date(start).getTime() + minutes * 60_000).toISOString();
  assert.equal((await invite(b.r, b.app, { starts_at: later(29) })).status, 409, 'one shared minute is a clash');
  const next = await ok(invite(b.r, b.app, { starts_at: later(30) }), 201);
  await ok(b.r.put(`/interviews/${next.id}`, details({ starts_at: later(35) })));
});

test('interviews need the right stage, time and place', async () => {
  const r = await recruiter();
  const app = await apply(await student(), await post(r));
  assert.equal((await invite(r, app)).status, 409, 'not before the application is reviewed');
  await ok(move(r, app, 'under_review'));
  const refused = async (over, field) => {
    const res = await invite(r, app, over);
    assert.equal(res.status, 400, JSON.stringify(over));
    assert.ok(res.body.fields[field], `${field}: ${JSON.stringify(res.body)}`);
  };
  await refused({ starts_at: at(-1) }, 'starts_at');
  await refused({ starts_at: at(24 * 400) }, 'starts_at');
  await refused({ starts_at: '2027-01-05T15:00' }, 'starts_at');
  await refused({ minutes: 5 }, 'minutes');
  await refused({ place: '' }, 'place');
  await refused({ place: 'javascript:alert(1)' }, 'place');
  await ok(invite(r, app), 201);
});

test('only the company on the application can arrange its interviews', async () => {
  const { r, s, app } = await shortlisted();
  const { id } = await ok(invite(r, app), 201);
  const other = await recruiter();
  assert.equal((await invite(other, app)).status, 404);
  assert.equal((await other.put(`/interviews/${id}`, details())).status, 404);
  assert.equal((await other.post(`/interviews/${id}/cancel`, {})).status, 404);
  assert.equal((await invite(s, app)).status, 403);
  assert.equal((await client().get('/interviews')).status, 401);
});

test('faculty see when an interview is but not the link to it', async () => {
  const { r, app } = await shortlisted();
  await ok(invite(r, app), 201);
  const [seen] = (await detail(await faculty(boss), app)).interviews;
  assert.equal(seen.minutes, 30);
  assert.equal(seen.place, undefined);
  assert.equal((await boss.get('/interviews')).status, 403);
});

test('an interview that has started can no longer be changed', async () => {
  const { r, app } = await shortlisted();
  const { id } = await ok(invite(r, app), 201);
  await query("update interviews set starts_at = now() - interval '5 minutes' where id = $1", [id]);
  assert.equal((await r.put(`/interviews/${id}`, details())).status, 409);
  assert.equal((await ok(r.get('/interviews'))).interviews.length, 1, 'it stays listed until it ends');
});

test('a student confirms, or asks for another time, and a new time needs a new answer', async () => {
  const { r, s, app } = await shortlisted();
  const { id } = await ok(invite(r, app), 201);
  const reply = (c, body) => c.post(`/interviews/${id}/reply`, body);
  assert.ok((await ok(reply(s, { reply: 'new_time' }), 400)).fields.note);
  await ok(reply(s, { reply: 'new_time', note: 'I have an exam. Any time after 4 pm works.' }));
  assert.equal((await detail(r, app)).interviews[0].reply_note, 'I have an exam. Any time after 4 pm works.');
  await ok(r.put(`/interviews/${id}`, details({ starts_at: at(55) })));
  assert.equal((await detail(s, app)).interviews[0].reply, 'waiting');
  await ok(reply(s, { reply: 'confirmed' }));
  const heard = (await ok(r.get('/notifications'))).notifications.map((n) => n.title);
  assert.match(heard[0], /confirmed the interview/);
  assert.equal((await reply(await student(), { reply: 'confirmed' })).status, 404);
  assert.equal((await reply(r, { reply: 'confirmed' })).status, 403);
});

test('withdrawing or deciding cancels interviews that have not happened', async () => {
  for (const [to, by] of [['withdrawn', 's'], ['rejected', 'r'], ['offered', 'r']]) {
    const people = await shortlisted();
    const { r, s, app } = people;
    const past = await ok(invite(r, app), 201);
    await query("update interviews set starts_at = now() - interval '1 day' where id = $1", [past.id]);
    await ok(invite(r, app), 201);
    await ok(move(people[by], app, to));
    assert.deepEqual((await detail(s, app)).interviews.map((v) => v.status), ['cancelled', 'scheduled'], `${to}: only the coming one is cancelled`);
  }
});

test('the calendar file follows the format calendars expect', () => {
  const file = calendarEvent({
    uid: 'interview-1@internhub', revision: 2, updated: new Date('2027-01-04T06:00:00Z'), start: new Date('2027-01-05T09:30:00Z'), minutes: 45,
    title: 'Interview with Rao, Sons; Co', place: 'Floor 3\nPune', note: 'नमस्ते '.repeat(20),
  });
  assert.match(file, /DTSTART:20270105T093000Z\r\nDTEND:20270105T101500Z\r\n/);
  assert.ok(file.includes('SUMMARY:Interview with Rao\\, Sons\\; Co\r\n'));
  assert.ok(file.includes('LOCATION:Floor 3\\nPune\r\n'), 'a line break cannot start a new calendar field');
  for (const line of file.split('\r\n')) assert.ok(Buffer.byteLength(line) <= 75, line);
  assert.ok(file.replace(/\r\n /g, '').includes(`DESCRIPTION:${'नमस्ते '.repeat(20)}`), 'unfolding gives the text back');
});

test('both sides can download the interview, and nobody else', async () => {
  const { r, s, app } = await shortlisted();
  const { id } = await ok(invite(r, app), 201);
  const file = await s.get(`/interviews/${id}/calendar.ics`);
  assert.equal(file.status, 200);
  assert.match(file.headers['content-type'], /text\/calendar/);
  assert.match(file.text, /SEQUENCE:0/);
  await ok(r.post(`/interviews/${id}/cancel`, {}));
  assert.match((await r.get(`/interviews/${id}/calendar.ics`)).text, /SEQUENCE:1[^]*STATUS:CANCELLED/);
  assert.equal((await (await student()).get(`/interviews/${id}/calendar.ics`)).status, 404);
});
