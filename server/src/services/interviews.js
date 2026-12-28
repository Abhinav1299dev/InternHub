import { many, one, transaction } from '../config/db.js';
import { badRequest, conflict, forbidden, notFound } from '../utils/errors.js';
import { notify } from './activity.js';
import { canSee } from './workflow.js';

/** Stages in which a company may arrange an interview. */
const OPEN = ['under_review', 'shortlisted'];

const APPLICATION = `
  select a.id, a.status, a.student_id, i.title, i.company_id, i.posted_by, c.name as company, s.department_id, u.full_name as student
    from applications a
    join internships i on i.id = a.internship_id
    join companies c on c.id = i.company_id
    join students s on s.user_id = a.student_id
    join users u on u.id = a.student_id`;

const FIELDS = 'v.id, v.application_id, v.starts_at, v.minutes, v.mode, v.place, v.note, v.status, v.cancel_reason, v.reply, v.reply_note, v.revision, v.updated_at';

async function lockApplication(db, user, id) {
  const app = await one(`${APPLICATION} where a.id = $1 for update of a`, [id], db);
  if (!app || !canSee(user, app)) throw notFound('Application');
  if (!OPEN.includes(app.status)) throw conflict('Interviews can only be arranged while an application is under review or shortlisted.');
  return app;
}

/** Locks the application and then reads the interview, so a change made a moment ago is not overwritten. */
async function lockInterview(db, user, id) {
  const found = await one('select application_id from interviews where id = $1', [id], db);
  if (!found) throw notFound('Interview');
  const app = await one(`${APPLICATION} where a.id = $1 for update of a`, [found.application_id], db);
  if (!canSee(user, app)) throw notFound('Interview');
  const interview = await one(`select ${FIELDS} from interviews v where v.id = $1`, [id], db);
  if (interview.status === 'cancelled') throw conflict('This interview was cancelled.');
  if (interview.starts_at <= new Date()) throw conflict('This interview has already started.');
  return { app, interview };
}

/** A student cannot be in two interviews at once, whichever companies they are with. */
async function checkStudentIsFree(db, app, v, except = 0) {
  if (v.starts_at <= new Date()) throw badRequest('Choose a time in the future.', { starts_at: 'Choose a time in the future.' });
  await db.query('select 1 from students where user_id = $1 for no key update', [app.student_id]);
  const clash = await one(`
    select 1 from interviews v join applications a on a.id = v.application_id
     where a.student_id = $1 and v.status = 'scheduled' and v.id <> $4
       and v.starts_at < $2::timestamptz + $3::int * interval '1 minute'
       and v.starts_at + v.minutes * interval '1 minute' > $2::timestamptz`,
  [app.student_id, v.starts_at, v.minutes, except], db);
  if (clash) throw conflict('The student already has an interview at that time. Choose another time.');
}

const link = (app) => `/applications/${app.id}`;

export function scheduleInterview(user, applicationId, v) {
  return transaction(async (db) => {
    const app = await lockApplication(db, user, applicationId);
    await checkStudentIsFree(db, app, v);
    const { id } = await one(`insert into interviews (application_id, scheduled_by, starts_at, minutes, mode, place, note)
      values ($1, $2, $3, $4, $5, $6, $7) returning id`, [app.id, user.id, v.starts_at, v.minutes, v.mode, v.place, v.note || null], db);
    await notify(db, app.student_id, `${app.company} invited you to an interview for ${app.title}`, link(app));
    return { id };
  });
}

export function changeInterview(user, id, v) {
  return transaction(async (db) => {
    const { app } = await lockInterview(db, user, id);
    await checkStudentIsFree(db, app, v, id);
    await db.query(`update interviews set starts_at = $2, minutes = $3, mode = $4, place = $5, note = $6,
      reply = 'waiting', reply_note = null, revision = revision + 1, updated_at = now() where id = $1`,
    [id, v.starts_at, v.minutes, v.mode, v.place, v.note || null]);
    await notify(db, app.student_id, `${app.company} changed your interview for ${app.title}`, link(app));
    return { id };
  });
}

export function cancelInterview(user, id, reason) {
  return transaction(async (db) => {
    const { app } = await lockInterview(db, user, id);
    await db.query("update interviews set status = 'cancelled', cancel_reason = $2, revision = revision + 1, updated_at = now() where id = $1", [id, reason || null]);
    await notify(db, app.student_id, `${app.company} cancelled your interview for ${app.title}`, link(app));
    return { id };
  });
}

/** The student confirms, or asks for another time and says when they are free. */
export function replyToInterview(user, id, reply, note) {
  return transaction(async (db) => {
    const { app } = await lockInterview(db, user, id);
    if (reply === 'new_time' && !note) throw badRequest('Say when you are free.', { note: 'Say when you are free.' });
    await db.query('update interviews set reply = $2, reply_note = $3, updated_at = now() where id = $1', [id, reply, note || null]);
    await notify(db, app.posted_by, reply === 'confirmed'
      ? `${app.student} confirmed the interview for ${app.title}`
      : `${app.student} asked for another interview time for ${app.title}`, link(app));
    return { id };
  });
}

/** Faculty and the placement office see when an interview is, not the private link to it. */
export async function interviewsFor(user, applicationId) {
  const rows = await many(`select ${FIELDS} from interviews v where v.application_id = $1 order by v.starts_at desc, v.id desc`, [applicationId]);
  if (['student', 'recruiter'].includes(user.role)) return rows;
  return rows.map(({ id, starts_at, minutes, mode, status, reply }) => ({ id, starts_at, minutes, mode, status, reply }));
}

export async function interviewDetails(user, id) {
  const row = await one(`select ${FIELDS}, a.student_id, i.title, i.company_id, c.name as company, u.full_name as student
    from interviews v join applications a on a.id = v.application_id join internships i on i.id = a.internship_id
    join companies c on c.id = i.company_id join users u on u.id = a.student_id where v.id = $1`, [id]);
  if (!row || !canSee(user, row)) throw notFound('Interview');
  return row;
}

const MINE = { student: ['a.student_id', 'id'], recruiter: ['i.company_id', 'company_id'] };

/** Interviews that have not finished yet, soonest first. */
export function upcomingInterviews(user) {
  const [column, key] = MINE[user.role] ?? [];
  if (!column) throw forbidden();
  return many(`select ${FIELDS}, i.title, c.name as company, u.full_name as student
    from interviews v
    join applications a on a.id = v.application_id
    join internships i on i.id = a.internship_id
    join companies c on c.id = i.company_id
    join users u on u.id = a.student_id
   where ${column} = $1 and v.status = 'scheduled' and v.starts_at + v.minutes * interval '1 minute' > now()
   order by v.starts_at limit 50`, [user[key]]);
}
