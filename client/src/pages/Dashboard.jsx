import { Link } from 'react-router-dom';
import { ComingInterviews } from '../components/Interviews.jsx';
import { useSession } from '../components/session.jsx';
import { Empty, JobRow, Loaded, Logo, Status, useLoad, useTitle } from '../components/ui.jsx';
import { STATUS, ago, plural, shortDate, timeRange } from '../utils/format.js';

/** The one or two things waiting on this person, before anything else. */
function Todo({ items }) {
  if (!items.length) return <p className="sub">Nothing is waiting on you right now.</p>;
  return <section className="todo"><h2>Waiting on you</h2><ul>{items.map((t) => <li key={t.key}><div><strong>{t.title}</strong><span>{t.detail}</span></div><Link className="btn" to={t.to}>{t.action}</Link></li>)}</ul></section>;
}

function Student() {
  const profile = useLoad('/users/profile');
  const apps = useLoad('/applications');
  const picks = useLoad('/internships/recommended');
  const coming = useLoad('/interviews');
  const interviews = coming.data?.interviews ?? [];
  return (
    <>
      <h1>Overview</h1>
      <Loaded from={profile}>{({ profile: p }) => (
        <Loaded from={apps}>{({ applications }) => {
          const todo = [];
          for (const a of applications.filter((x) => x.status === 'offered')) todo.push({ key: a.id, title: `${a.company} made you an offer`, detail: `${a.title}. Accept or decline it.`, to: `/applications/${a.id}`, action: 'See offer' });
          for (const v of interviews.filter((x) => x.reply === 'waiting')) todo.push({ key: `i${v.id}`, title: `${v.company} invited you to an interview`, detail: timeRange(v.starts_at, v.minutes), to: `/applications/${v.application_id}`, action: 'Reply' });
          if (!p.resume) todo.push({ key: 'cv', title: 'Upload your résumé', detail: 'You need one before you can apply.', to: '/profile', action: 'Upload' });
          if (!p.skills.length) todo.push({ key: 'skills', title: 'Add your skills', detail: 'They decide which internships are suggested to you.', to: '/profile', action: 'Add skills' });
          if (p.cgpa === null) todo.push({ key: 'cgpa', title: 'Add your CGPA', detail: 'Some internships ask for a minimum.', to: '/profile', action: 'Add CGPA' });
          const open = applications.filter((a) => !['rejected', 'withdrawn', 'declined', 'completed'].includes(a.status));
          return (
            <>
              <Todo items={todo} />
              <ComingInterviews interviews={interviews} role="student" />
              {open.length > 0 && (
                <section>
                  <div className="section-head"><h2>In progress</h2><Link to="/applications">All applications</Link></div>
                  <ul className="lines">{open.slice(0, 5).map((a) => <li key={a.id}><Logo size={40} company={{ id: a.company_id, name: a.company, logo: a.logo }} /><div><Link to={`/applications/${a.id}`}>{a.title}</Link><small>{a.company}, updated {ago(a.updated_at)}</small></div><Status value={a.status} /></li>)}</ul>
                </section>
              )}
            </>
          );
        }}</Loaded>
      )}</Loaded>
      <section>
        <div className="section-head"><h2>Suggested for you</h2><Link to="/how-matching-works">How this works</Link></div>
        <Loaded from={picks}>{(d) => (d.internships.length
          ? <ul className="jobs">{d.internships.map((j) => <JobRow key={j.id} job={j} />)}</ul>
          : <Empty title="No suggestions yet"><p>Add a few skills to your profile and matching internships will appear here.</p><Link className="btn" to="/profile">Edit profile</Link></Empty>)}</Loaded>
      </section>
    </>
  );
}

function Recruiter() {
  const profile = useLoad('/users/profile');
  const jobs = useLoad('/internships/mine');
  const coming = useLoad('/interviews');
  const interviews = coming.data?.interviews ?? [];
  return (
    <>
      <h1>Overview</h1>
      <Loaded from={profile}>{({ profile: p }) => (
        <>
          {p.company_status === 'pending' && <p className="notice">The placement office is checking {p.company}. You can prepare drafts now and publish once you are verified.</p>}
          {p.company_status === 'rejected' && <p className="notice bad">{p.company} was not verified. {p.status_note}</p>}
          <Loaded from={jobs}>{({ internships }) => (internships.length ? (
            <>
              <Todo items={[
                ...interviews.filter((v) => v.reply === 'new_time').map((v) => ({ key: `i${v.id}`, title: `${v.student} asked for another interview time`, detail: v.reply_note, to: `/applications/${v.application_id}`, action: 'Change time' })),
                ...internships.filter((j) => j.unread > 0).map((j) => ({ key: j.id, title: plural(j.unread, 'new application'), detail: j.title, to: `/manage/${j.id}`, action: 'Review' })),
              ]} />
              <ComingInterviews interviews={interviews} role="recruiter" />
              <section>
                <div className="section-head"><h2>Your internships</h2><Link className="btn" to="/manage/new">Post an internship</Link></div>
                <JobTable jobs={internships} />
              </section>
            </>
          ) : <Empty title="Post your first internship"><p>Describe the work, the skills and the dates. You can save a draft and publish later.</p><Link className="btn" to="/manage/new">Post an internship</Link></Empty>)}</Loaded>
        </>
      )}</Loaded>
    </>
  );
}

export function JobTable({ jobs }) {
  const state = (j) => ({ draft: 'Draft', closed: 'Closed', open: `Open until ${shortDate(j.apply_by)}` })[j.status];
  return (
    <div className="scroll"><table>
      <thead><tr><th>Internship</th><th>State</th><th>Applicants</th><th>Openings filled</th></tr></thead>
      <tbody>{jobs.map((j) => <tr key={j.id}><td><Link to={`/manage/${j.id}`}>{j.title}</Link></td><td>{state(j)}</td><td>{j.applicants}{j.unread > 0 && <small>{j.unread} new</small>}</td><td>{j.filled} of {j.openings}</td></tr>)}</tbody>
    </table></div>
  );
}

function Faculty() {
  const students = useLoad('/faculty/students');
  return (
    <>
      <h1>Overview</h1>
      <Loaded from={students}>{({ students: all }) => {
        const waiting = all.filter((s) => s.status === 'accepted');
        const reports = all.filter((s) => s.to_review > 0);
        const active = all.filter((s) => s.status === 'approved');
        return (
          <>
            <Todo items={[
              ...waiting.map((s) => ({ key: `n${s.id}`, title: `${s.full_name} needs an NOC`, detail: `${s.title} at ${s.company}`, to: `/applications/${s.application_id}`, action: 'Review' })),
              ...reports.map((s) => ({ key: `r${s.id}`, title: `${plural(s.to_review, 'report')} from ${s.full_name}`, detail: `${s.title} at ${s.company}`, to: `/applications/${s.application_id}`, action: 'Read' })),
            ]} />
            <section>
              <div className="section-head"><h2>Your department</h2><Link to="/students">All students</Link></div>
              <dl className="totals"><div><dt>Students</dt><dd>{all.length}</dd></div><div><dt>On an internship</dt><dd>{active.length}</dd></div><div><dt>Waiting for an NOC</dt><dd>{waiting.length}</dd></div><div><dt>Not applied yet</dt><dd>{all.filter((s) => !s.applications).length}</dd></div></dl>
            </section>
          </>
        );
      }}</Loaded>
    </>
  );
}

function Bars({ rows, unit }) {
  const max = Math.max(1, ...rows.map((r) => r.total));
  return (
    <ul className="bars">{rows.map((r) => (
      <li key={r.name}><span>{r.name}</span><span className="bar-track"><i style={{ width: `${(r.total / max) * 100}%` }} />{r.part !== undefined && <i className="part" style={{ width: `${(r.part / max) * 100}%` }} />}</span><b>{r.part !== undefined ? `${r.part} of ${r.total}` : r.total}<span className="sr"> {unit}</span></b></li>
    ))}</ul>
  );
}

function Weeks({ weeks }) {
  const max = Math.max(1, ...weeks.map((w) => w.count));
  return (
    <figure className="weeks">
      <div>{weeks.map((w) => <span key={w.week}><b>{w.count || ''}</b><i style={{ height: `${(w.count / max) * 120}px` }} /></span>)}</div>
      <figcaption><span>Week of {shortDate(weeks[0].week)}</span><span>This week</span></figcaption>
    </figure>
  );
}

function Admin() {
  const load = useLoad('/admin/overview');
  return (
    <>
      <div className="title-row"><h1>Placement overview</h1><a className="btn quiet" href="/api/admin/placements.csv">Download placements</a></div>
      <Loaded from={load}>{({ totals: t, funnel, departments, skills, weeks }) => (
        <>
          <Todo items={t.pending_companies ? [{ key: 'c', title: `${plural(t.pending_companies, 'company', 'companies')} waiting to be verified`, detail: 'They cannot publish internships until you decide.', to: '/admin/companies', action: 'Review' }] : []} />
          <dl className="totals">
            <div><dt>Students</dt><dd>{t.students}</dd></div><div><dt>Verified companies</dt><dd>{t.companies}</dd></div>
            <div><dt>Open internships</dt><dd>{t.open_internships}</dd></div><div><dt>Students with an NOC</dt><dd>{t.placed}</dd></div>
          </dl>
          <div className="charts">
            <section><h2>Applications by stage</h2><Bars unit="applications" rows={Object.keys(STATUS).map((s) => ({ name: STATUS[s].label, total: funnel.find((f) => f.status === s)?.count ?? 0 })).filter((r) => r.total)} /></section>
            <section><h2>Students with an NOC, by department</h2><Bars unit="students" rows={departments.map((d) => ({ name: d.name, total: d.students, part: d.placed }))} /></section>
            <section><h2>Applications each week</h2><Weeks weeks={weeks} /></section>
            <section>
              <h2>Skills companies ask for</h2>
              <div className="scroll"><table><thead><tr><th>Skill</th><th>Open internships</th><th>Students who have it</th></tr></thead><tbody>{skills.map((s) => <tr key={s.name}><td>{s.name}</td><td>{s.wanted}</td><td>{s.have}</td></tr>)}</tbody></table></div>
            </section>
          </div>
        </>
      )}</Loaded>
    </>
  );
}

export function Dashboard() {
  useTitle('Overview');
  const { user } = useSession();
  const View = { student: Student, recruiter: Recruiter, faculty: Faculty, admin: Admin }[user.role];
  return <View />;
}
