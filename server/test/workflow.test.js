import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { admin, apply, client, day, draft, faculty, move, one, pool, post, query, recruiter, resetDatabase, simplePdf, student, upload } from './helpers.js';

let boss;
before(async () => { await resetDatabase(); boss = await admin(); });
after(() => pool.end());

const ok = async (promise) => { const res = await promise; assert.equal(res.status, 200, JSON.stringify(res.body)); return res.body; };

test('from application to certificate', async () => {
  const [r, s, f] = [await recruiter(), await student(), await faculty(boss)];
  const job = await post(r);
  const a = await apply(s, job);
  await ok(move(r, a, 'under_review'));
  await ok(move(r, a, 'shortlisted'));
  await ok(move(r, a, 'offered'));
  await ok(move(s, a, 'accepted'));
  await ok(move(f, a, 'approved'));

  const { application } = await ok(s.get(`/applications/${a.id}`));
  assert.deepEqual(application.events.map((e) => e.to_status), ['applied', 'under_review', 'shortlisted', 'offered', 'accepted', 'approved']);
  assert.match(application.noc_code, /^NOC-[2-9A-Z]{10}$/);

  const { certificate } = await ok(client().get(`/certificates/${application.noc_code.toLowerCase()}`));
  assert.equal(certificate.student, s.user.full_name);
  assert.ok(!('email' in certificate) && !('cgpa' in certificate));
  assert.equal((await client().get('/certificates/NOC-AAAAAAAAAA')).status, 404);

  // Weekly reports wait for the start date.
  const report = { week_no: 1, hours: 38, summary: 'Set up the project and fixed two small bugs in the importer.' };
  assert.equal((await s.post(`/applications/${a.id}/reports`, report)).status, 409);
  await query('update internships set apply_by = current_date - 9, starts_on = current_date - 7 where id = $1', [job.id]);
  assert.equal((await s.post(`/applications/${a.id}/reports`, report)).status, 201);
  assert.equal((await s.post(`/applications/${a.id}/reports`, report)).status, 409);
  const detail = await ok(f.get(`/applications/${a.id}`));
  await ok(f.post(`/applications/${a.id}/reports/${detail.application.reports[0].id}/feedback`, { feedback: 'Good start.' }));
  await ok(move(f, a, 'completed'));
});

test('steps cannot be skipped or taken by the wrong person', async () => {
  const [r, s, f] = [await recruiter(), await student(), await faculty(boss)];
  const a = await apply(s, await post(r));
  assert.equal((await move(r, a, 'offered')).status, 409);
  assert.equal((await move(s, a, 'accepted')).status, 409);
  assert.equal((await move(s, a, 'shortlisted')).status, 403);
  assert.equal((await move(f, a, 'approved')).status, 409);
  assert.equal((await move(boss, a, 'rejected')).status, 403);
  assert.equal((await one('select count(*) as n from application_events where application_id = $1', [a.id])).n, 1);
});

test('another company, student or department cannot see or change an application', async () => {
  const [r, s] = [await recruiter(), await student({ department: 1 })];
  const a = await apply(s, await post(r));
  for (const outsider of [await recruiter(), await student(), await faculty(boss, 2)]) {
    assert.equal((await outsider.get(`/applications/${a.id}`)).status, 404);
    assert.equal((await move(outsider, a, 'rejected')).status, 404);
    assert.equal((await outsider.get('/applications')).body.applications.length, 0);
    assert.equal((await outsider.get(`/users/${s.user.id}/resume`)).status, 404);
  }
  assert.equal((await r.get(`/users/${s.user.id}/resume`)).status, 200);
  await ok(move(s, a, 'withdrawn'));
  assert.equal((await r.get(`/users/${s.user.id}/resume`)).status, 404, 'withdrawing takes the résumé back');
});

test('two offers at the same moment cannot fill one opening', async () => {
  const r = await recruiter();
  const job = await post(r, { openings: 1 });
  const apps = [];
  for (let i = 0; i < 4; i += 1) apps.push(await apply(await student(), job));
  for (const a of apps) await ok(move(r, a, 'shortlisted'));
  const statuses = (await Promise.all(apps.map((a) => move(r, a, 'offered')))).map((x) => x.status).sort();
  assert.deepEqual(statuses, [200, 409, 409, 409]);
});

test('a student can hold only one confirmed internship, even with two clicks at once', async () => {
  const s = await student();
  const apps = [];
  for (let i = 0; i < 2; i += 1) {
    const r = await recruiter();
    const a = await apply(s, await post(r));
    await ok(move(r, a, 'shortlisted'));
    await ok(move(r, a, 'offered'));
    apps.push(a);
  }
  const statuses = (await Promise.all(apps.map((a) => move(s, a, 'accepted')))).map((x) => x.status).sort();
  assert.deepEqual(statuses, [200, 409]);
});

test('faculty must give a reason when they decline', async () => {
  const [r, s, f] = [await recruiter(), await student(), await faculty(boss)];
  const a = await apply(s, await post(r));
  for (const [who, to] of [[r, 'shortlisted'], [r, 'offered'], [s, 'accepted']]) await ok(move(who, a, to));
  assert.equal((await move(f, a, 'declined')).status, 400);
  await ok(move(f, a, 'declined', 'The dates overlap with your exams.'));
});

test('who may apply', async () => {
  const r = await recruiter();
  const strict = await post(r, { min_cgpa: 8 });
  const tryIt = async (s, job) => (await s.post('/applications', { internship_id: job.id }));
  assert.match((await tryIt(await student({ cgpa: 7.9 }), strict)).body.error, /CGPA of 8/);
  assert.match((await tryIt(await student({ cgpa: '' }), strict)).body.error, /Add your CGPA/);
  assert.match((await tryIt(await student({ resume: false }), strict)).body.error, /résumé/);
  const s = await student({ cgpa: 8 });
  assert.equal((await tryIt(s, strict)).status, 201);
  assert.equal((await tryIt(s, strict)).status, 409);
  assert.equal((await tryIt(r, strict)).status, 403);
  await query('update internships set apply_by = current_date - 1 where id = $1', [strict.id]);
  assert.equal((await tryIt(await student(), strict)).status, 409);
});

test('an unverified company can save a draft but not publish', async () => {
  const r = await recruiter({ verified: false });
  assert.equal((await r.post('/internships', draft())).status, 403);
  const res = await r.post('/internships', draft({ status: 'draft' }));
  assert.equal(res.status, 201);
  assert.equal((await client().get(`/internships/${res.body.internship.id}`)).status, 404);
  assert.equal((await boss.post(`/admin/companies/${r.user.company_id}/decision`, { status: 'rejected' })).status, 400);
  await ok(boss.post(`/admin/companies/${r.user.company_id}/decision`, { status: 'verified' }));
  await ok(r.put(`/internships/${res.body.internship.id}`, draft()));
  assert.equal((await client().get(`/internships/${res.body.internship.id}`)).status, 200);
});

test('recruiters can only change their own internships', async () => {
  const [mine, other] = [await recruiter(), await recruiter()];
  const job = await post(mine);
  assert.equal((await other.put(`/internships/${job.id}`, draft())).status, 404);
  assert.equal((await other.delete(`/internships/${job.id}`)).status, 404);
  assert.equal((await other.get(`/internships/${job.id}/suggestions`)).status, 404);
  await apply(await student(), job);
  assert.equal((await mine.delete(`/internships/${job.id}`)).status, 409, 'applied-to internships are closed, not deleted');
  const empty = await post(mine);
  assert.equal((await mine.delete(`/internships/${empty.id}`)).status, 204);
});

test('dates must make sense', async () => {
  const r = await recruiter();
  const res = await r.post('/internships', draft({ apply_by: day(40), starts_on: day(30) }));
  assert.equal(res.status, 400);
  assert.ok(res.body.fields.apply_by);
});

test('an empty stipend is asked for, not taken as unpaid', async () => {
  const r = await recruiter();
  const res = await r.post('/internships', draft({ stipend_monthly: '' }));
  assert.equal(res.status, 400);
  assert.ok(res.body.fields.stipend_monthly);
  assert.equal((await r.post('/internships', draft({ stipend_monthly: 0 }))).status, 201);
});

test('filters take several choices and count what each one would add', async () => {
  const r = await recruiter();
  await post(r, { title: 'Lathe intern', city: 'Rajkot', field: 'mechanical', mode: 'onsite' });
  await post(r, { title: 'Poster intern', city: 'Surat', field: 'design', mode: 'remote' });
  const body = await ok(client().get('/internships?field=mechanical,design&city=rajkot'));
  assert.deepEqual(body.internships.map((i) => i.title), ['Lathe intern']);
  assert.deepEqual(body.counts.city.map((c) => c.value).sort(), ['Rajkot', 'Surat'], 'city counts ignore the city filter itself');
  assert.deepEqual(body.counts.field, [{ value: 'mechanical', count: 1 }]);
  assert.equal((await client().get('/internships?field=wizardry')).status, 400);
});

test('company pages and logos', async () => {
  const r = await recruiter();
  const job = await post(r);
  const { logo } = (await r.agent.post('/api/companies/logo').set('x-internhub', '1')
    .attach('logo', Buffer.from('\x89PNG\r\n\x1a\n picture', 'latin1'), 'logo.png')).body;
  assert.ok(logo);
  const page = await ok(client().get(`/companies/${job.company_id}`));
  assert.equal(page.company.logo, logo);
  assert.deepEqual(page.internships.map((i) => i.id), [job.id]);
  const image = await client().get(`/companies/${job.company_id}/logo`);
  assert.equal(image.headers['content-type'], 'image/png');
  const svg = await r.agent.post('/api/companies/logo').set('x-internhub', '1').attach('logo', Buffer.from('<svg onload="alert(1)"/>'), 'logo.png');
  assert.equal(svg.status, 400);
  const outsider = await student();
  assert.equal((await outsider.agent.post('/api/companies/logo').set('x-internhub', '1')).status, 403);
});

test('search, filters and hostile input', async () => {
  const r = await recruiter();
  await post(r, { title: 'Zebra tracking intern', city: 'Nashik', mode: 'remote', stipend_monthly: 41000 });
  const find = async (qs) => (await ok(client().get(`/internships?${qs}`))).internships.map((i) => i.title);
  assert.deepEqual(await find('q=zebra'), ['Zebra tracking intern']);
  assert.deepEqual(await find('city=nashik&mode=remote&stipend=41000'), ['Zebra tracking intern']);
  assert.deepEqual(await find('city=nashik&stipend=41001'), []);
  assert.deepEqual(await find('q=%25'), [], 'a percent sign is a character, not a wildcard');
  assert.equal((await client().get("/internships?q=')%3B drop table users%3B--&page=-4&sort=x")).status, 200);
  assert.equal((await client().get('/internships/99999999999999')).status, 400);
});

test('recruiters are only shown students who agreed to be found', async () => {
  const r = await recruiter();
  const job = await post(r, { required: ['Figma'], optional: [] });
  const hidden = await student({ skills: ['Figma'] });
  const shown = await student({ skills: ['Figma'], discoverable: true });
  const { students } = await ok(r.get(`/internships/${job.id}/suggestions`));
  assert.deepEqual(students.map((s) => s.id), [shown.user.id]);
  assert.ok(!('email' in students[0]) && !('phone' in students[0]));
  assert.equal((await r.post(`/internships/${job.id}/invite`, { student_id: hidden.user.id })).status, 404);
  assert.equal((await r.post(`/internships/${job.id}/invite`, { student_id: shown.user.id })).status, 204);
  assert.equal((await r.post(`/internships/${job.id}/invite`, { student_id: shown.user.id })).status, 409);
  assert.equal((await ok(shown.get('/notifications'))).unread, 1);
});

test('résumé upload checks the file itself and suggests skills', async () => {
  const s = await student({ resume: false });
  assert.equal((await upload(s, Buffer.from('<script>alert(1)</script>'))).status, 400);
  assert.equal((await upload(s, Buffer.from('%PDF-1.4 broken'))).status, 400);
  assert.equal((await upload(s, Buffer.alloc(2 * 1024 * 1024 + 1))).status, 400);
  const res = await upload(s, simplePdf(['Asha', 'Built with React.js, PostgreSQL and Docker']), '../../"evil".pdf');
  assert.equal(res.status, 201);
  assert.deepEqual(res.body.found.sort(), ['Docker', 'PostgreSQL', 'React']);
  assert.doesNotMatch(res.body.resume.filename, /["/]/);
});
