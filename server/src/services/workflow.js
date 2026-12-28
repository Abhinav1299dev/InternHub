import { randomInt } from 'node:crypto';
import { badRequest, conflict, forbidden, notFound } from '../utils/errors.js';
import { one, transaction } from '../config/db.js';
import { audit, notify } from './activity.js';
import { TRANSITIONS, nextSteps } from './transitions.js';

export { nextSteps };

const NEEDS_NOTE = new Set(['declined']);
const ENDS_INTERVIEWS = new Set(['offered', 'rejected', 'withdrawn']);
const HOLDS_SEAT = ['offered', 'accepted', 'approved', 'completed'];

const MESSAGE = {
  under_review: (a) => `${a.company} is reviewing your application for ${a.title}`,
  shortlisted: (a) => `You're shortlisted for ${a.title} at ${a.company}`,
  offered: (a) => `${a.company} has offered you ${a.title}. Accept or decline it`,
  rejected: (a) => `${a.company} did not take your application for ${a.title} further`,
  approved: (a) => `Your NOC for ${a.title} at ${a.company} is ready`,
  declined: (a) => `Your department did not approve ${a.title} at ${a.company}`,
  completed: (a) => `${a.title} at ${a.company} is marked complete`,
};

// No 0/O or 1/I/L, so a code can be read aloud or copied from paper.
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const newCode = () => `NOC-${Array.from({ length: 10 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('')}`;

export function canSee(user, app) {
  if (user.role === 'admin') return true;
  if (user.role === 'student') return app.student_id === user.id;
  if (user.role === 'recruiter') return app.company_id === user.company_id;
  if (user.role === 'faculty') return app.department_id === user.department_id;
  return false;
}

const LOCKED = `
  select a.id, a.status, a.student_id, a.internship_id, i.title, i.openings, i.company_id, i.posted_by,
         c.name as company, s.department_id, u.full_name as student
    from applications a
    join internships i on i.id = a.internship_id
    join companies c on c.id = i.company_id
    join students s on s.user_id = a.student_id
    join users u on u.id = a.student_id
   where a.id = $1`;

export async function moveApplication(user, id, to, note) {
  return transaction(async (db) => {
    // Lock the internship first, so two offers for the last seat cannot both go through.
    await db.query('select 1 from internships where id = (select internship_id from applications where id = $1) for update', [id]);
    const app = await one(`${LOCKED} for update of a`, [id], db);
    // Someone else's application looks the same as one that does not exist.
    if (!app || !canSee(user, app)) throw notFound('Application');
    if (!nextSteps(user.role, app.status).includes(to)) {
      if (Object.values(TRANSITIONS).some((t) => t[app.status]?.includes(to))) throw forbidden();
      throw conflict(`This application is now "${app.status.replace('_', ' ')}", so that step is no longer available.`);
    }
    if (NEEDS_NOTE.has(to) && !note) throw badRequest('Add a reason so the student knows what to fix.', { note: 'Add a reason.' });

    if (to === 'offered') {
      const { taken } = await one(
        'select count(*) as taken from applications where internship_id = $1 and status = any($2::application_status[])',
        [app.internship_id, HOLDS_SEAT], db,
      );
      if (taken >= app.openings) throw conflict(`All ${app.openings} openings already have an offer.`);
    }
    if (to === 'accepted') {
      const active = await one(
        "select 1 from applications where student_id = $1 and status in ('accepted', 'approved')", [app.student_id], db);
      if (active) throw conflict('You already have a confirmed internship. Complete it before accepting another.');
    }

    await db.query('update applications set status = $2, updated_at = now() where id = $1', [id, to]);
    await db.query(
      'insert into application_events (application_id, actor_id, from_status, to_status, note) values ($1, $2, $3, $4, $5)',
      [id, user.id, app.status, to, note || null],
    );

    if (to === 'approved') {
      await db.query('insert into certificates (application_id, code, issued_by) values ($1, $2, $3)', [id, newCode(), user.id]);
      await audit(db, user.id, 'Issued NOC', 'application', id, `${app.student}, ${app.title} at ${app.company}`);
    }

    // The student's time is free again for other companies.
    if (ENDS_INTERVIEWS.has(to)) {
      await db.query(`update interviews set status = 'cancelled', revision = revision + 1, updated_at = now()
        where application_id = $1 and status = 'scheduled' and starts_at > now()`, [id]);
    }

    const link = `/applications/${id}`;
    if (MESSAGE[to]) await notify(db, app.student_id, MESSAGE[to](app), link);
    if (to === 'accepted') {
      const staff = (await db.query('select user_id from faculty where department_id = $1', [app.department_id])).rows;
      await notify(db, app.posted_by, `${app.student} accepted your offer for ${app.title}`, link);
      await notify(db, staff.map((f) => f.user_id), `${app.student} needs an NOC for ${app.title} at ${app.company}`, link);
    }
    if (to === 'withdrawn') await notify(db, app.posted_by, `${app.student} withdrew from ${app.title}`, link);
    if (['approved', 'declined'].includes(to)) {
      const result = to === 'approved' ? 'approved' : 'did not approve';
      await notify(db, app.posted_by, `The college ${result} ${app.student} for ${app.title}`, link);
    }
    return { id, status: to };
  });
}
