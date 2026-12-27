import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useSession } from '../components/session.jsx';
import { Dialog, Empty, Field, Loaded, Problem, SkillPicker, useAction, useLoad, useTitle } from '../components/ui.jsx';
import { api } from '../services/api.js';
import { FIELDS, MODES, closing, plural } from '../utils/format.js';
import { ApplicationTable } from './Applications.jsx';
import { JobTable } from './Dashboard.jsx';

export function Manage() {
  useTitle('Internships');
  const jobs = useLoad('/internships/mine');
  return (
    <>
      <div className="title-row"><h1>Internships</h1><Link className="btn" to="/manage/new">Post an internship</Link></div>
      <Loaded from={jobs}>{(d) => (d.internships.length ? <JobTable jobs={d.internships} /> : <Empty title="Nothing posted yet"><p>Your drafts and published internships will be listed here.</p></Empty>)}</Loaded>
    </>
  );
}

function Suggestions({ job }) {
  const load = useLoad(`/internships/${job.id}/suggestions`);
  const { busy, error, run } = useAction();
  const [sent, setSent] = useState([]);
  const invite = (id) => run(async () => { await api.post(`/internships/${job.id}/invite`, { student_id: id }); setSent((s) => [...s, id]); });
  return (
    <section>
      <h2>Students who fit but have not applied</h2>
      <p>Only students who chose to be found are listed. They decide whether to apply.</p>
      <Problem error={error} />
      <Loaded from={load}>{({ students }) => (students.length ? (
        <ul className="lines">{students.map((s) => (
          <li key={s.id}><div><strong>{s.full_name}</strong><small>{s.headline || s.department}. {s.match.score}% match: {s.match.matched.join(', ')}</small></div>
            <button className="btn quiet" disabled={busy || sent.includes(s.id)} onClick={() => invite(s.id)}>{sent.includes(s.id) ? 'Invited' : 'Invite to apply'}</button></li>
        ))}</ul>
      ) : <p>No one fits closely enough right now.</p>)}</Loaded>
    </section>
  );
}

export function ManageOne() {
  const { id } = useParams();
  const navigate = useNavigate();
  const load = useLoad(`/internships/${id}`);
  const apps = useLoad(`/applications?internship=${id}`);
  const { busy, error, run } = useAction();
  const [asking, setAsking] = useState(false);
  const job = load.data?.internship;
  useTitle(job?.title ?? 'Internship');
  const setState = (status) => run(async () => { await api.put(`/internships/${id}`, { ...job, status }); setAsking(false); load.reload(); });
  return (
    <>
      <p className="back"><Link to="/manage">Internships</Link></p>
      <Loaded from={load}>{() => (
        <>
          <h1>{job.title}</h1>
          <p className="sub">{{ draft: 'Draft, only you can see it', closed: 'Closed to applications', open: closing(job.apply_by) }[job.status]}. {plural(job.openings, 'opening')}.</p>
          <Problem error={error} />
          <div className="actions">
            {job.status === 'draft' && <button className="btn" disabled={busy} onClick={() => setState('open')}>Publish</button>}
            <Link className="btn quiet" to={`/manage/${id}/edit`}>Edit</Link>
            {job.status === 'open' && <><Link className="btn quiet" to={`/internships/${id}`}>View public page</Link><button className="btn quiet" onClick={() => setAsking('close')}>Close applications</button></>}
            {apps.data?.applications.length === 0 && <button className="btn danger" onClick={() => setAsking('delete')}>Delete</button>}
          </div>
          {asking && (
            <Dialog title={asking === 'close' ? 'Close applications?' : 'Delete this internship?'} onClose={() => setAsking(false)}>
              <p>{asking === 'close' ? 'Students can no longer apply. You can still review and make offers to those who did.' : 'Nobody has applied, so it can be deleted. This cannot be undone.'}</p>
              <Problem error={error} />
              <div className="actions">
                {asking === 'close' ? <button className="btn" disabled={busy} onClick={() => setState('closed')}>Close applications</button>
                  : <button className="btn danger" disabled={busy} onClick={() => run(async () => { await api.delete(`/internships/${id}`); navigate('/manage'); })}>Delete</button>}
                <button className="btn quiet" onClick={() => setAsking(false)}>Go back</button>
              </div>
            </Dialog>
          )}
          <section>
            <h2>Applicants</h2>
            <Loaded from={apps}>{({ applications }) => (applications.length
              ? <><p>Sorted by <Link to="/how-matching-works">match</Link>. Use it to decide whom to read first, not whom to reject.</p><ApplicationTable rows={applications} role="recruiter" showMatch /></>
              : <p>{job.status === 'open' ? 'No one has applied yet.' : 'No applications.'}</p>)}</Loaded>
          </section>
          {job.status === 'open' && <Suggestions job={job} />}
        </>
      )}</Loaded>
    </>
  );
}

const BLANK = { title: '', field: '', description: '', city: '', mode: 'hybrid', stipend_monthly: '', duration_weeks: '', openings: 1, min_cgpa: 0, starts_on: '', apply_by: '', required: [], optional: [], status: 'draft' };

function Editor({ initial, id }) {
  const { meta } = useSession();
  const { busy, error, run, fields } = useAction();
  const navigate = useNavigate();
  const [v, setV] = useState(initial);
  const set = (key, value) => setV((old) => ({ ...old, [key]: value }));
  const bind = (key) => ({ value: v[key], onChange: (e) => set(key, e.target.value), error: fields[key] });
  const save = (status) => run(async () => {
    const d = await (id ? api.put(`/internships/${id}`, { ...v, status }) : api.post('/internships', { ...v, status }));
    navigate(`/manage/${d.internship.id}`);
  });
  const live = initial.status !== 'draft';
  return (
    <form className="panel" onSubmit={(e) => { e.preventDefault(); save(live ? initial.status : 'open'); }} noValidate>
      <div className="grid">
        <Field wide label="Title" {...bind('title')} hint="Say what the intern will do, for example: Dashboard developer intern" />
        <Field wide as="select" label="Field" {...bind('field')}><option value="">Choose a field</option>{Object.entries(FIELDS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Field>
        <Field wide as="textarea" rows="8" label="The work" {...bind('description')} hint="What will they do in the first month? Who will they work with?" />
        <SkillPicker label="Skills needed" hint="Only what someone truly needs on day one. These carry the most weight in matching." all={meta.skills.filter((s) => !v.optional.includes(s))} value={v.required} onChange={(x) => set('required', x)} error={fields.required} />
        <SkillPicker label="Good to have" all={meta.skills.filter((s) => !v.required.includes(s))} value={v.optional} onChange={(x) => set('optional', x)} error={fields.optional} />
        <Field label="City" {...bind('city')} />
        <Field as="select" label="Way of working" {...bind('mode')}>{Object.entries(MODES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Field>
        <Field label="Stipend a month, in rupees" type="number" min="0" step="500" {...bind('stipend_monthly')} />
        <Field label="Length in weeks" type="number" min="2" max="52" {...bind('duration_weeks')} />
        <Field label="Openings" type="number" min="1" {...bind('openings')} />
        <Field label="Minimum CGPA" type="number" min="0" max="10" step="0.1" {...bind('min_cgpa')} hint="0 means no minimum." />
        <Field label="Apply by" type="date" {...bind('apply_by')} />
        <Field label="Starts on" type="date" {...bind('starts_on')} />
      </div>
      <Problem error={error} />
      <div className="actions">
        <button className="btn" disabled={busy}>{live ? 'Save changes' : 'Publish'}</button>
        {!live && <button type="button" className="btn quiet" disabled={busy} onClick={() => save('draft')}>Save as draft</button>}
      </div>
    </form>
  );
}

export function EditInternship() {
  const { id } = useParams();
  useTitle(id ? 'Edit internship' : 'Post an internship');
  const load = useLoad(id ? `/internships/${id}` : null);
  return (
    <>
      <p className="back"><Link to={id ? `/manage/${id}` : '/manage'}>{id ? 'Back to internship' : 'Internships'}</Link></p>
      <h1>{id ? 'Edit internship' : 'Post an internship'}</h1>
      {id ? <Loaded from={load}>{(d) => <Editor id={id} initial={d.internship} />}</Loaded> : <Editor initial={BLANK} />}
    </>
  );
}
