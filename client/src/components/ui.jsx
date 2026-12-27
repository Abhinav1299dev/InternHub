import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api.js';
import { PATH, STATUS, ago, closing, daysUntil, initials, money, place, plural } from '../utils/format.js';
import { Icon } from './Icon.jsx';
import { useSession } from './session.jsx';

/** Load a GET endpoint. A slow answer to an old path can never replace a newer one. */
export function useLoad(path) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    if (!path) return undefined;
    let current = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    api.get(path).then(
      (data) => current && setState({ data, error: null, loading: false }),
      (error) => current && setState({ data: null, error, loading: false }),
    );
    return () => { current = false; };
  }, [path, turn]);
  return { ...state, reload: useCallback(() => setTurn((t) => t + 1), []) };
}

/** Run an action with a busy flag and an error to show next to it. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const run = async (fn) => {
    if (busy) return undefined;
    setBusy(true);
    setError(null);
    try {
      return await fn();
    } catch (err) {
      setError(err);
      return undefined;
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, run, fields: error?.fields ?? {} };
}

/** Close a menu on Escape or a click outside it. */
export function useDismiss(open, close) {
  const box = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const check = (e) => { if (e.key === 'Escape' || (e.type === 'pointerdown' && !box.current.contains(e.target))) close(); };
    document.addEventListener('pointerdown', check);
    document.addEventListener('keydown', check);
    return () => { document.removeEventListener('pointerdown', check); document.removeEventListener('keydown', check); };
  }, [open, close]);
  return box;
}

export function useTitle(title) {
  useEffect(() => { document.title = title ? `${title} | InternHub` : 'InternHub: internships, approved by your college'; }, [title]);
}

export function Loaded({ from, children }) {
  if (from.error) {
    return (
      <div className="notice bad" role="alert">
        <p>{from.error.message}</p>
        {from.error.status !== 404 && <button className="btn quiet" onClick={from.reload}>Try again</button>}
      </div>
    );
  }
  if (!from.data) return <div className="loading" role="status">Loading…</div>;
  return children(from.data);
}

export function Problem({ error }) {
  if (!error) return null;
  return <p className="notice bad" role="alert">{error.message}</p>;
}

export function Field({ label, hint, error, as: Tag = 'input', children, wide, ...props }) {
  const id = useId();
  return (
    <div className={`field${wide ? ' wide' : ''}`}>
      <label htmlFor={id}>{label}</label>
      <Tag id={id} aria-invalid={error ? true : undefined} aria-describedby={hint || error ? `${id}-d` : undefined} {...props}>{children}</Tag>
      {(error || hint) && <p id={`${id}-d`} className={error ? 'field-error' : 'hint'}>{error || hint}</p>}
    </div>
  );
}

export function SkillPicker({ label, hint, error, all, value, onChange }) {
  const id = useId();
  const left = all.filter((s) => !value.includes(s));
  return (
    <div className="field wide">
      <label htmlFor={id}>{label}</label>
      {value.length > 0 && (
        <ul className="picked">
          {value.map((s) => (
            <li key={s}>{s}<button type="button" aria-label={`Remove ${s}`} onClick={() => onChange(value.filter((x) => x !== s))}>×</button></li>
          ))}
        </ul>
      )}
      <select id={id} value="" aria-invalid={error ? true : undefined} onChange={(e) => e.target.value && onChange([...value, e.target.value])}>
        <option value="">Add a skill</option>
        {left.map((s) => <option key={s}>{s}</option>)}
      </select>
      {(error || hint) && <p className={error ? 'field-error' : 'hint'}>{error || hint}</p>}
    </div>
  );
}

export const Status = ({ value }) => <span className={`status ${STATUS[value].tone}`}>{STATUS[value].label}</span>;

export function Empty({ title, children }) {
  return <div className="empty"><h2>{title}</h2><div>{children}</div></div>;
}

export function Match({ match }) {
  if (!match) return null;
  return (
    <span className="match" title="How well this fits your profile">
      {match.score}% match
    </span>
  );
}

export function Logo({ company, size = 48 }) {
  const { id, name, logo } = company;
  const style = { width: size, height: size, fontSize: size * 0.36 };
  return logo
    ? <img className="logo" style={style} src={`/api/companies/${id}/logo?v=${logo}`} alt="" loading="lazy" />
    : <span className="logo" style={style} aria-hidden="true">{initials(name)}</span>;
}
const companyOf = (job) => ({ id: job.company_id, name: job.company, logo: job.logo });

/** Students save with one click. Visitors are asked to log in first. Other roles do not see it. */
export function SaveButton({ job, label }) {
  const { user } = useSession();
  const [saved, setSaved] = useState(Boolean(job.saved));
  const { busy, run } = useAction();
  if (user === undefined || (user && user.role !== 'student')) return null;
  const look = label ? 'btn quiet' : 'icon-btn';
  const text = saved ? 'Saved' : 'Save';
  if (!user) return <Link className={look} to={`/login?next=/internships/${job.id}`} aria-label={`Log in to save ${job.title}`}><Icon name="save" />{label && text}</Link>;
  const toggle = () => run(async () => {
    if (saved) await api.delete(`/internships/${job.id}/save`); else await api.put(`/internships/${job.id}/save`);
    setSaved(!saved);
  });
  return <button className={look} type="button" disabled={busy} aria-pressed={saved} aria-label={`${saved ? 'Remove' : 'Save'} ${job.title}`} onClick={toggle}><Icon name="save" filled={saved} />{label && text}</button>;
}

export function JobFacts({ job }) {
  return (
    <ul className="job-facts">
      <li><Icon name="place" size={17} />{place(job)}</li>
      <li><Icon name="pay" size={17} />{money(job.stipend_monthly)}</li>
      <li><Icon name="clock" size={17} />{plural(job.duration_weeks, 'week')}</li>
    </ul>
  );
}

export function JobRow({ job }) {
  const left = daysUntil(job.apply_by);
  return (
    <li className="job">
      <Logo company={companyOf(job)} />
      <div className="job-main">
        <h3><Link to={`/internships/${job.id}`}>{job.title}</Link></h3>
        <p className="job-company">{job.company}</p>
        <JobFacts job={job} />
        <ul className="tags">{job.required.map((s) => <li key={s}>{s}</li>)}</ul>
      </div>
      <div className="job-end">
        <SaveButton job={job} />
        <Match match={job.match} />
        <p>{left >= 0 && left <= 7 ? <span className="soon">{closing(job.apply_by)}</span> : `Posted ${ago(job.created_at)}`}</p>
      </div>
    </li>
  );
}

/** Where an application is on its way to a certificate. */
export function Track({ status }) {
  const at = PATH.indexOf(status);
  if (at < 0) return null;
  return (
    <ol className="track" aria-label={`Stage: ${STATUS[status].label}`}>
      {PATH.map((s, i) => <li key={s} className={i < at ? 'done' : i === at ? 'now' : ''} aria-current={i === at ? 'step' : undefined}>{STATUS[s].label}</li>)}
    </ol>
  );
}

/** Native dialog: the browser handles focus, Escape and the backdrop. */
export function Dialog({ title, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => { const d = ref.current; if (!d.open) d.showModal(); return () => d.close(); }, []);
  return (
    <dialog ref={ref} onCancel={(e) => { e.preventDefault(); onClose(); }} aria-label={title}>
      <h2>{title}</h2>
      {children}
    </dialog>
  );
}
