import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Stamp } from '../components/Slip.jsx';
import { Loaded, useLoad, useTitle } from '../components/ui.jsx';
import { STATUS, longDate, plural } from '../utils/format.js';

export function Verify() {
  const { code } = useParams();
  useTitle(code ? `Certificate ${code}` : 'Verify an NOC');
  const load = useLoad(code ? `/certificates/${encodeURIComponent(code)}` : null);
  const navigate = useNavigate();
  const [value, setValue] = useState(code ?? '');
  const c = load.data?.certificate;
  return (
    <div className="page narrow">
      <h1 className="no-print">Verify an NOC</h1>
      <form className="verify no-print" onSubmit={(e) => { e.preventDefault(); if (value.trim()) navigate(`/verify/${encodeURIComponent(value.trim().toUpperCase())}`); }}>
        <label htmlFor="code">Certificate code</label>
        <div><input id="code" value={value} onChange={(e) => setValue(e.target.value)} placeholder="NOC-" autoComplete="off" /><button className="btn">Check certificate</button></div>
      </form>
      {code && load.error?.status === 404 && <p className="notice bad" role="alert">No certificate has the code {code}. Check it against the printed copy. The letters I, L and O and the numbers 0 and 1 are never used.</p>}
      {code && load.error?.status !== 404 && <Loaded from={load}>{() => (
        <article className="certificate">
          <header><strong>No Objection Certificate</strong><span>{c.code}</span></header>
          <p>
            The Department of {c.department} has no objection to <u>{c.student}</u> (roll number <u>{c.roll_no}</u>) joining <u>{c.company}</u>, {c.city}, as <u>{c.title}</u> for{' '}
            <u>{plural(c.duration_weeks, 'week')}</u> from <u>{longDate(c.starts_on)}</u>.
          </p>
          <dl>
            <div><dt>Issued by</dt><dd>{c.issued_by}{c.issuer_designation && `, ${c.issuer_designation}`}</dd></div>
            <div><dt>Issued on</dt><dd>{longDate(c.issued_at)}</dd></div>
            <div><dt>Internship</dt><dd>{c.status === 'completed' ? STATUS.completed.label : 'Active'}</dd></div>
          </dl>
          <Stamp department={c.department} />
          <footer>Check this certificate at {window.location.host}/verify/{c.code}</footer>
        </article>
      )}</Loaded>}
      {c && <button className="btn quiet no-print" onClick={() => window.print()}>Print certificate</button>}
    </div>
  );
}

const PARTS = [
  ['Required skills', 60, 'The share of required skills that are on your profile. Two out of three earns 40 points.'],
  ['Résumé and profile text', 20, 'How closely your résumé and profile read like the description. Rare, specific words count for more than common ones.'],
  ['Good-to-have skills', 10, 'The share of optional skills you have. If a company lists none, these points move to required skills.'],
  ['City and way of working', 10, 'Whether the role fits the city and working style you chose. If you chose neither, you get half.'],
];

export function Matching() {
  useTitle('How matching works');
  return (
    <div className="page narrow">
      <h1>How matching works</h1>
      <p className="lead">Each internship gets a score out of 100 against your profile. It is simple arithmetic, so you can always see where the points came from.</p>
      <div className="weights" role="img" aria-label="Required skills 60, résumé text 20, good-to-have skills 10, city and way of working 10">{PARTS.map(([n, w]) => <i key={n} style={{ flex: w }}>{w}</i>)}</div>
      <dl className="parts">{PARTS.map(([name, w, text]) => <div key={name}><dt>{name}<span>{w} points</span></dt><dd>{text}</dd></div>)}</dl>
      <h2>What never counts</h2>
      <p className="prose">Your name, gender, department and college are not used. CGPA is not part of the score either. If a company sets a minimum, you either meet it or you do not, and a higher CGPA does not move you up.</p>
      <h2>What it cannot tell</h2>
      <p className="prose">The score knows what you listed, not how good you are at it. It is there to help you choose where to apply and to help recruiters decide whom to read first. No application is ever rejected by the score. A person makes every decision.</p>
      <h2>Your résumé</h2>
      <p className="prose">When you upload a PDF, InternHub looks for skills it knows and suggests them. Nothing is added to your profile until you agree. Your résumé can be opened by companies you apply to, your department and the placement office. If you withdraw an application, that company can no longer open it.</p>
      <p><Link className="btn" to="/internships">Find internships</Link></p>
    </div>
  );
}

export function NotFound() {
  useTitle('Page not found');
  return <div className="page narrow"><h1>This page does not exist</h1><p className="lead">The link may be old, or the address may have a typing mistake.</p><Link className="btn" to="/internships">Find internships</Link></div>;
}
