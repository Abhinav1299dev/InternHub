import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Interviews } from '../components/Interviews.jsx';
import { useSession } from '../components/session.jsx';
import { Dialog, Empty, Field, Loaded, Logo, Problem, Status, Track, useAction, useLoad, useTitle } from '../components/ui.jsx';
import { api } from '../services/api.js';
import { ACTIONS, STATUS, ago, longDate, money, place, plural, shortDate } from '../utils/format.js';

const TITLES = { student: 'My applications', recruiter: 'Applicants', faculty: 'Approvals and applications', admin: 'Applications' };

export function Applications() {
  const { user } = useSession();
  useTitle(TITLES[user.role]);
  const [params, setParams] = useSearchParams();
  const status = params.get('status') ?? '';
  const list = useLoad('/applications');
  const student = user.role === 'student';
  return (
    <>
      <h1>{TITLES[user.role]}</h1>
      <Loaded from={list}>{({ applications }) => {
        const present = Object.keys(STATUS).filter((s) => applications.some((a) => a.status === s));
        const rows = applications.filter((a) => !status || a.status === status);
        if (!applications.length) {
          return student
            ? <Empty title="You have not applied anywhere yet"><p>Your applications and their progress will be listed here.</p><Link className="btn" to="/internships">Find internships</Link></Empty>
            : <Empty title="No applications yet"><p>They will appear here as soon as students apply.</p></Empty>;
        }
        return (
          <>
            <div className="tabs" role="group" aria-label="Filter by stage">
              <button aria-pressed={!status} onClick={() => setParams({})}>All {applications.length}</button>
              {present.map((s) => <button key={s} aria-pressed={status === s} onClick={() => setParams({ status: s })}>{STATUS[s].label} {applications.filter((a) => a.status === s).length}</button>)}
            </div>
            <ApplicationTable rows={rows} role={user.role} />
          </>
        );
      }}</Loaded>
    </>
  );
}

export function ApplicationTable({ rows, role, showMatch }) {
  const student = role === 'student';
  return (
    <div className="scroll">
      <table>
        <thead><tr><th>{student ? 'Internship' : 'Student'}</th>{!showMatch && <th>{student ? 'Company' : 'Internship'}</th>}{showMatch && <><th>Match</th><th>CGPA</th></>}<th>Stage</th><th>Last change</th></tr></thead>
        <tbody>{rows.map((a) => (
          <tr key={a.id}>
            <td><Link to={`/applications/${a.id}`}>{student ? a.title : a.student}</Link>{!student && <small>{a.department}, class of {a.grad_year}</small>}</td>
            {!showMatch && <td>{student ? <span className="with-logo"><Logo size={28} company={{ id: a.company_id, name: a.company, logo: a.logo }} />{a.company}</span> : a.title}{['faculty', 'admin'].includes(role) && <small>{a.company}</small>}</td>}
            {showMatch && <><td>{a.match.score}%{a.match.missing.length > 0 && <small>Missing {a.match.missing.join(', ')}</small>}</td><td>{a.cgpa ?? 'Not given'}</td></>}
            <td><Status value={a.status} /></td>
            <td>{ago(a.updated_at)}</td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}

const CONFIRM = {
  accepted: 'Your department will be asked to issue the NOC. You can hold one confirmed internship at a time.',
  withdrawn: 'The company will be told, and it will no longer be able to open your résumé. You cannot apply to this internship again.',
  rejected: 'The student will be told. You can add a short reason to help them.',
  declined: 'The student and the company will be told. Say what needs to change.',
  approved: 'This issues a No Objection Certificate in your name.',
  completed: 'This closes the internship and frees the student to accept another.',
  offered: 'The student will be asked to accept or decline.',
};

function Steps({ app, reload }) {
  const { busy, error, run, fields } = useAction();
  const [step, setStep] = useState(null);
  const [note, setNote] = useState('');
  const send = (to, text = '') => run(async () => { await api.post(`/applications/${app.id}/status`, { status: to, note: text }); setStep(null); setNote(''); reload(); });
  if (!app.next.length) return null;
  const label = (s) => (s === 'withdrawn' && app.status === 'offered' ? 'Decline offer' : ACTIONS[s]);
  const danger = (s) => ['rejected', 'declined', 'withdrawn'].includes(s);
  return (
    <div className="steps">
      {!step && <Problem error={error} />}
      <div className="actions">{app.next.map((s, i) => (
        <button key={s} className={`btn${danger(s) ? ' danger' : i ? ' quiet' : ''}`} disabled={busy} onClick={() => (CONFIRM[s] ? setStep(s) : send(s))}>{label(s)}</button>
      ))}</div>
      {step && (
        <Dialog title={label(step)} onClose={() => setStep(null)}>
          <form onSubmit={(e) => { e.preventDefault(); send(step, note); }}>
            <p>{CONFIRM[step]}</p>
            <Field as="textarea" rows="3" label={step === 'declined' ? 'Reason' : 'Note (optional)'} value={note} onChange={(e) => setNote(e.target.value)} error={fields.note} />
            <Problem error={fields.note ? null : error} />
            <div className="actions"><button className={`btn${danger(step) ? ' danger' : ''}`} disabled={busy}>{label(step)}</button><button type="button" className="btn quiet" onClick={() => setStep(null)}>Go back</button></div>
          </form>
        </Dialog>
      )}
    </div>
  );
}

function ReportForm({ app, reload }) {
  const { busy, error, run, fields } = useAction();
  const next = Math.max(0, ...app.reports.map((r) => r.week_no)) + 1;
  if (next > app.duration_weeks) return null;
  const submit = (e) => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget));
    run(async () => { await api.post(`/applications/${app.id}/reports`, body); reload(); });
  };
  return (
    <form key={next} className="report-form" onSubmit={submit} noValidate>
      <h3>Send a weekly report</h3>
      <div className="pair"><Field label="Week" name="week_no" type="number" min="1" max={app.duration_weeks} defaultValue={next} error={fields.week_no} /><Field label="Hours worked" name="hours" type="number" min="0" max="80" error={fields.hours} /></div>
      <Field as="textarea" rows="4" label="What did you work on?" name="summary" error={fields.summary} />
      <Problem error={Object.keys(fields).length ? null : error} />
      <button className="btn" disabled={busy}>Send report</button>
    </form>
  );
}

function Feedback({ app, report, reload }) {
  const { busy, error, run, fields } = useAction();
  const [text, setText] = useState('');
  return (
    <form onSubmit={(e) => { e.preventDefault(); run(async () => { await api.post(`/applications/${app.id}/reports/${report.id}/feedback`, { feedback: text }); reload(); }); }}>
      <Field as="textarea" rows="2" label={`Feedback for week ${report.week_no}`} value={text} onChange={(e) => setText(e.target.value)} error={fields.feedback} />
      <Problem error={fields.feedback ? null : error} />
      <button className="btn quiet" disabled={busy}>Send feedback</button>
    </form>
  );
}

export function ApplicationDetail() {
  const { id } = useParams();
  const { user } = useSession();
  const load = useLoad(`/applications/${id}`);
  const app = load.data?.application;
  const student = user.role === 'student';
  useTitle(app ? (student ? app.title : `${app.student}, ${app.title}`) : 'Application');
  const started = app && new Date(`${app.starts_on}T00:00:00`) <= new Date();
  return (
    <>
      <p className="back"><Link to="/applications">{TITLES[user.role]}</Link></p>
      <Loaded from={load}>{() => (
        <>
          <div className="title-row"><h1>{student ? app.title : app.student}</h1><Status value={app.status} /></div>
          <p className="sub">{student ? app.company : <>For <Link to={`/internships/${app.internship_id}`}>{app.title}</Link> at {app.company}</>}</p>
          <Track status={app.status} />
          <Steps app={app} reload={load.reload} />
          {app.noc_code && <p className="notice good">The No Objection Certificate is ready. <Link to={`/verify/${app.noc_code}`}>Open {app.noc_code}</Link></p>}
          <div className="detail">
            <div>
              <Interviews app={app} role={user.role} reload={load.reload} />
              {['approved', 'completed'].includes(app.status) && (
                <section>
                  <h2>Weekly reports</h2>
                  {student && app.status === 'approved' && (started ? <ReportForm app={app} reload={load.reload} /> : <p>Your first report opens on {longDate(app.starts_on)}.</p>)}
                  {!app.reports.length && !(student && app.status === 'approved') && <p>No reports have been sent yet.</p>}
                  {app.reports.map((r) => (
                    <article key={r.id} className="report">
                      <h3>Week {r.week_no}<span>{r.hours} hours, sent {shortDate(r.created_at)}</span></h3>
                      <p className="prose">{r.summary}</p>
                      {r.feedback ? <blockquote>{r.feedback}<cite>{r.reviewer}</cite></blockquote> : user.role === 'faculty' && <Feedback app={app} report={r} reload={load.reload} />}
                    </article>
                  ))}
                </section>
              )}
              <section>
                <h2>{student ? 'Your note' : 'Note from the student'}</h2>
                <p className="prose">{app.cover_note || 'No note was added.'}</p>
              </section>
              <section>
                <h2>History</h2>
                <ol className="history">{[...app.events].reverse().map((e) => (
                  <li key={e.id}><strong>{e.from_status === 'offered' && e.to_status === 'accepted' ? 'Offer accepted' : STATUS[e.to_status].label}</strong><span>{e.actor}, {longDate(e.created_at)}</span>{e.note && <p>{e.note}</p>}</li>
                ))}</ol>
              </section>
            </div>
            <div className="side">
              {!student && (
                <dl className="facts">
                  <div><dt>Roll number</dt><dd>{app.roll_no}</dd></div>
                  <div><dt>Department</dt><dd>{app.department}</dd></div>
                  <div><dt>Class of</dt><dd>{app.grad_year}</dd></div>
                  <div><dt>CGPA</dt><dd>{app.cgpa ?? 'Not given'}</dd></div>
                  <div><dt>Skills</dt><dd>{app.skills.join(', ') || 'None listed'}</dd></div>
                  {app.has_resume && !(user.role === 'recruiter' && app.status === 'withdrawn') && <div><dt>Résumé</dt><dd><a href={`/api/users/${app.student_id}/resume`} target="_blank" rel="noreferrer">Open PDF</a></dd></div>}
                </dl>
              )}
              <dl className="facts">
                <div><dt>Stipend</dt><dd>{money(app.stipend_monthly)}</dd></div>
                <div><dt>Where</dt><dd>{place(app)}</dd></div>
                <div><dt>Starts</dt><dd>{longDate(app.starts_on)}</dd></div>
                <div><dt>Length</dt><dd>{plural(app.duration_weeks, 'week')}</dd></div>
              </dl>
            </div>
          </div>
        </>
      )}</Loaded>
    </>
  );
}
