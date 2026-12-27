import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useSession } from '../components/session.jsx';
import { Icon } from '../components/Icon.jsx';
import { Dialog, Empty, Field, JobFacts, JobRow, Loaded, Logo, Problem, SaveButton, Status, useAction, useLoad, useTitle } from '../components/ui.jsx';
import { api } from '../services/api.js';
import { FIELDS, MODES, ago, longDate, plural } from '../utils/format.js';

const STIPENDS = [15000, 20000, 25000, 30000];
const LENGTHS = [12, 16, 24];
const LISTS = ['field', 'city', 'mode'];
const atLeast = (n) => `₹${Number(n).toLocaleString('en-IN')} or more`;
const upTo = (n) => `Up to ${n} weeks`;

/** Search state lives in the address, so a search can be bookmarked, shared and undone with Back. */
function useSearch() {
  const [params, setParams] = useSearchParams();
  const list = (key) => (params.get(key) ?? '').split(',').filter(Boolean);
  const set = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    if (key !== 'page') next.delete('page');
    setParams(next);
  };
  const has = (key, value) => list(key).some((v) => v.toLowerCase() === value.toLowerCase());
  const toggle = (key, value) => set(key, (has(key, value) ? list(key).filter((v) => v.toLowerCase() !== value.toLowerCase()) : [...list(key), value]).join(','));
  return { params, get: (key) => params.get(key) ?? '', list, set, has, toggle, clear: () => setParams({}) };
}

function Choices({ title, name, search, counts, labels }) {
  // A ticked choice stays listed even when nothing matches it any more.
  const extra = search.list(name).filter((v) => !counts.some((c) => c.value.toLowerCase() === v.toLowerCase())).map((value) => ({ value, count: 0 }));
  return (
    <fieldset><legend>{title}</legend>
      {[...counts, ...extra].map(({ value, count }) => (
        <label key={value}><input type="checkbox" checked={search.has(name, value)} onChange={() => search.toggle(name, value)} />{labels?.[value] ?? value}<span>{count}</span></label>
      ))}
    </fieldset>
  );
}

function OneOf({ title, name, search, any, options, label }) {
  return (
    <fieldset><legend>{title}</legend>
      {['', ...options.map(String)].map((v) => <label key={v}><input type="radio" name={name} checked={search.get(name) === v} onChange={() => search.set(name, v)} />{v ? label(v) : any}</label>)}
    </fieldset>
  );
}

function Active({ search }) {
  const LABELS = { field: FIELDS, mode: MODES };
  const on = [
    ...(search.get('q') ? [['q', `“${search.get('q')}”`, () => search.set('q', '')]] : []),
    ...LISTS.flatMap((k) => search.list(k).map((v) => [`${k}${v}`, LABELS[k]?.[v] ?? v, () => search.toggle(k, v)])),
    ...(search.get('stipend') ? [['stipend', atLeast(search.get('stipend')), () => search.set('stipend', '')]] : []),
    ...(search.get('weeks') ? [['weeks', upTo(search.get('weeks')), () => search.set('weeks', '')]] : []),
  ];
  if (!on.length) return null;
  return (
    <ul className="active-filters">
      {on.map(([key, label, remove]) => <li key={key}><button aria-label={`Remove ${label}`} onClick={remove}>{label}<Icon name="close" size={14} /></button></li>)}
      <li><button className="text-btn" onClick={search.clear}>Clear all</button></li>
    </ul>
  );
}

export function Internships() {
  useTitle('Internships');
  const search = useSearch();
  const { get, set } = search;
  const load = useLoad(`/internships?${search.params}`);
  const [showing, setShowing] = useState(false);
  const turn = (page) => { set('page', String(page)); window.scrollTo(0, 0); };
  return (
    <div className="page">
      <h1>Internships</h1>
      <form key={get('q')} className="search" role="search" onSubmit={(e) => { e.preventDefault(); set('q', new FormData(e.currentTarget).get('q').trim()); }}>
        <label><Icon name="search" /><span className="sr">Role, skill or company</span><input name="q" defaultValue={get('q')} placeholder="Role, skill or company" /></label>
        <button className="btn">Search</button>
      </form>
      <Loaded from={load}>{(d) => (
        <div className="browse">
          <button className="btn quiet filter-toggle" aria-expanded={showing} onClick={() => setShowing(!showing)}>{showing ? 'Hide filters' : 'Show filters'}</button>
          <form className={`filter-panel${showing ? ' open' : ''}`} aria-label="Filters" onSubmit={(e) => e.preventDefault()}>
            <Choices title="Field" name="field" search={search} counts={d.counts.field} labels={FIELDS} />
            <Choices title="City" name="city" search={search} counts={d.counts.city} />
            <Choices title="Way of working" name="mode" search={search} counts={d.counts.mode} labels={MODES} />
            <OneOf title="Monthly stipend" name="stipend" search={search} any="Any amount" options={STIPENDS} label={atLeast} />
            <OneOf title="Length" name="weeks" search={search} any="Any length" options={LENGTHS} label={upTo} />
          </form>
          <div>
            <div className="results-head">
              <p role="status"><strong>{plural(d.total, 'internship')}</strong></p>
              <label>Sort by <select value={get('sort')} onChange={(e) => set('sort', e.target.value)}><option value="">Newest</option><option value="closing">Closing soonest</option><option value="stipend">Highest stipend</option></select></label>
            </div>
            <Active search={search} />
            {d.total === 0
              ? <Empty title="No internships match these filters"><p>Remove a filter or try a shorter search.</p><button className="btn" onClick={search.clear}>Clear filters</button></Empty>
              : <ul className="jobs">{d.internships.map((j) => <JobRow key={j.id} job={j} />)}</ul>}
            {d.pages > 1 && (
              <nav className="pager" aria-label="Pages">
                <button className="btn quiet" disabled={d.page <= 1} onClick={() => turn(d.page - 1)}>Previous</button>
                {Array.from({ length: d.pages }, (_, i) => i + 1).filter((n) => Math.abs(n - d.page) < 4).map((n) => <button key={n} className="page-no" aria-current={n === d.page ? 'page' : undefined} onClick={() => turn(n)}>{n}</button>)}
                <button className="btn quiet" disabled={d.page >= d.pages} onClick={() => turn(d.page + 1)}>Next</button>
              </nav>
            )}
          </div>
        </div>
      )}</Loaded>
    </div>
  );
}

const PARTS = [['required', 'Required skills'], ['optional', 'Good-to-have skills'], ['text', 'Résumé reads like the role'], ['preference', 'City and way of working']];

function Fit({ job }) {
  const { match } = job;
  const max = { required: job.optional.length ? 60 : 70, optional: job.optional.length ? 10 : 0, text: 20, preference: 10 };
  return (
    <section className="fit">
      <h2>{match.score}% match with your profile</h2>
      <dl>{PARTS.filter(([k]) => max[k]).map(([k, label]) => (
        <div key={k}><dt>{label}</dt><dd><span className="meter" aria-hidden="true"><i style={{ width: `${(match.parts[k] / max[k]) * 100}%` }} /></span>{match.parts[k]} of {max[k]}</dd></div>
      ))}</dl>
      {match.missing.length > 0 && <p>Not on your profile yet: <strong>{match.missing.join(', ')}</strong></p>}
      {!match.eligible && <p className="notice bad">This role needs a CGPA of {job.min_cgpa}. Check the CGPA on your <Link to="/profile">profile</Link>.</p>}
      <Link to="/how-matching-works">How this is worked out</Link>
    </section>
  );
}

function ApplyDialog({ job, onClose, onDone }) {
  const { busy, error, run, fields } = useAction();
  const [note, setNote] = useState('');
  const submit = (e) => {
    e.preventDefault();
    run(async () => { await api.post('/applications', { internship_id: job.id, cover_note: note }); onDone(); });
  };
  return (
    <Dialog title={`Apply for ${job.title}`} onClose={onClose}>
      <form onSubmit={submit}>
        <p>{job.company} will see your profile, the résumé you uploaded and this note.</p>
        <Field as="textarea" rows="6" label="Why this internship?" hint="Optional. Two or three sentences are plenty." value={note} maxLength={2000} onChange={(e) => setNote(e.target.value)} error={fields.cover_note} />
        <Problem error={error} />
        <div className="actions"><button className="btn" disabled={busy}>{busy ? 'Sending…' : 'Send application'}</button><button type="button" className="btn quiet" onClick={onClose}>Cancel</button></div>
      </form>
    </Dialog>
  );
}

function Actions({ job, reload }) {
  const { user } = useSession();
  const [applying, setApplying] = useState(false);
  if (job.application) {
    return <div className="applied"><Status value={job.application.status} /><Link className="btn" to={`/applications/${job.application.id}`}>View your application</Link></div>;
  }
  if (!job.open) return <p className="notice">This internship is not taking applications.</p>;
  if (!user) return <div className="actions"><Link className="btn" to={`/login?next=/internships/${job.id}`}>Log in to apply</Link><SaveButton job={job} label /></div>;
  if (user.role !== 'student') return null;
  return (
    <>
      <div className="actions">
        <button className="btn" onClick={() => setApplying(true)}>Apply</button>
        <SaveButton job={job} label />
      </div>
      {applying && <ApplyDialog job={job} onClose={() => setApplying(false)} onDone={() => { setApplying(false); reload(); }} />}
    </>
  );
}

function MoreAt({ job }) {
  const load = useLoad(`/companies/${job.company_id}`);
  const others = load.data?.internships.filter((j) => j.id !== job.id) ?? [];
  if (!others.length) return null;
  return <><h2>More at {job.company}</h2><ul className="jobs">{others.map((j) => <JobRow key={j.id} job={j} />)}</ul></>;
}

export function InternshipDetail() {
  const { id } = useParams();
  const load = useLoad(`/internships/${id}`);
  const job = load.data?.internship;
  useTitle(job ? `${job.title} at ${job.company}` : 'Internship');
  return (
    <div className="page">
      <p className="back"><Link to="/internships">Internships</Link></p>
      <Loaded from={load}>{() => (
        <>
          <header className="job-head">
            <Logo company={{ id: job.company_id, name: job.company, logo: job.logo }} size={72} />
            <div>
              <h1>{job.title}</h1>
              <p className="sub"><Link to={`/companies/${job.company_id}`}>{job.company}</Link>, {job.industry.toLowerCase()}. Posted {ago(job.created_at)}.</p>
              <JobFacts job={job} />
            </div>
            <Actions job={job} reload={load.reload} />
          </header>
          <div className="detail">
            <article>
              <h2>The work</h2>
              {job.description.split(/\n+/).map((p, i) => <p key={i} className="prose">{p}</p>)}
              <h2>Skills you need</h2>
              <ul className="tags big">{job.required.map((s) => <li key={s}>{s}</li>)}</ul>
              {job.optional.length > 0 && <><h2>Good to have</h2><ul className="tags big">{job.optional.map((s) => <li key={s}>{s}</li>)}</ul></>}
              {job.company_about && <><h2>About {job.company}</h2><p className="prose">{job.company_about}</p></>}
              <MoreAt job={job} />
            </article>
            <div className="side">
              {job.match && <Fit job={job} />}
              <dl className="facts">
                <div><dt>Apply by</dt><dd>{longDate(job.apply_by)}</dd></div>
                <div><dt>Starts</dt><dd>{longDate(job.starts_on)}</dd></div>
                <div><dt>Openings</dt><dd>{job.openings}</dd></div>
                <div><dt>Minimum CGPA</dt><dd>{job.min_cgpa > 0 ? job.min_cgpa : 'None'}</dd></div>
              </dl>
            </div>
          </div>
        </>
      )}</Loaded>
    </div>
  );
}
