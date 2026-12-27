import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Icon } from '../components/Icon.jsx';
import { Signature, Stamp } from '../components/Slip.jsx';
import { JobRow, Loaded, Logo, useLoad, useTitle } from '../components/ui.jsx';
import { FIELDS, closing, plural } from '../utils/format.js';
import { CompanyList } from './Companies.jsx';

const POPULAR = ['React', 'Python', 'Figma', 'SQL', 'SolidWorks', 'Embedded systems'];

function SearchBar({ cities }) {
  const navigate = useNavigate();
  const submit = (e) => {
    e.preventDefault();
    const params = new URLSearchParams([...new FormData(e.currentTarget)].filter(([, v]) => v.trim()));
    navigate(`/internships?${params}`);
  };
  return (
    <form className="search" role="search" onSubmit={submit}>
      <label><Icon name="search" /><span className="sr">Role, skill or company</span><input name="q" placeholder="Role, skill or company" /></label>
      <label><Icon name="place" /><span className="sr">City</span><select name="city" defaultValue=""><option value="">All cities</option>{cities.map((c) => <option key={c.value}>{c.value}</option>)}</select></label>
      <button className="btn">Search</button>
    </form>
  );
}

function CheckCertificate() {
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  return (
    <form className="check" onSubmit={(e) => { e.preventDefault(); if (code.trim()) navigate(`/verify/${encodeURIComponent(code.trim())}`); }}>
      <h2>Check a certificate</h2>
      <label htmlFor="noc">Enter the code printed on the NOC</label>
      <div><input id="noc" value={code} onChange={(e) => setCode(e.target.value)} placeholder="NOC-" autoComplete="off" /><button className="btn quiet">Check</button></div>
    </form>
  );
}

function Triplicate() {
  return (
    <figure className="triplicate" aria-label="Example of a No Objection Certificate signed by a student, a company and the faculty">
      <div className="sheet pink" aria-hidden="true" />
      <div className="sheet yellow" aria-hidden="true" />
      <div className="sheet white">
        <header><strong>No Objection Certificate</strong><span>Student copy</span></header>
        <p>
          The department has no objection to <u>Meera Joshi</u>, class of 2027, joining <u>Neer Instruments</u> as <u>Sensor power intern</u> for <u>24 weeks</u>.
        </p>
        <div className="signatures">
          <Signature who="student" name="Meera Joshi" role="Student" order={0} />
          <Signature who="company" name="Srinivas Reddy" role="Neer Instruments" order={1} />
          <Signature who="faculty" name="Arvind Menon" role="Faculty" order={2} />
        </div>
        <Stamp department="Electronics and Communication" />
      </div>
    </figure>
  );
}

const STEPS = [
  ['Apply', 'Send your profile, your résumé and a short note in one go.'],
  ['Accept an offer', 'Your department is told as soon as you accept.'],
  ['Get approved', 'A faculty member checks the role, dates and stipend, then signs.'],
  ['Print the NOC', 'It carries a code that anyone can check on this site.'],
];

export function Home() {
  useTitle();
  const latest = useLoad('/internships?sort=newest');
  const ending = useLoad('/internships?sort=closing');
  const firms = useLoad('/companies');
  const counts = latest.data?.counts;
  const hiring = firms.data?.companies.filter((c) => c.open_count) ?? [];
  return (
    <>
      <section className="hero">
        <div className="hero-in">
          <h1>Internships your college can approve</h1>
          <p>{latest.data && firms.data ? `${plural(latest.data.total, 'open internship')} at ${plural(hiring.length, 'verified company', 'verified companies')}` : 'Open internships at verified companies'}</p>
          <SearchBar cities={counts?.city ?? []} />
          <ul className="popular"><li>Popular:</li>{POPULAR.map((s) => <li key={s}><Link to={`/internships?q=${encodeURIComponent(s)}`}>{s}</Link></li>)}</ul>
        </div>
      </section>

      <nav className="fields" aria-label="Browse by field">
        {Object.entries(FIELDS).map(([key, label]) => (
          <Link key={key} to={`/internships?field=${key}`}><Icon name={key} size={24} /><strong>{label}</strong><span>{counts ? `${counts.field.find((f) => f.value === key)?.count ?? 0} open` : ' '}</span></Link>
        ))}
      </nav>

      <div className="home-cols">
        <section>
          <div className="section-head"><h2>Latest internships</h2><Link to="/internships">See all</Link></div>
          <Loaded from={latest}>{(d) => <ul className="jobs">{d.internships.slice(0, 6).map((j) => <JobRow key={j.id} job={j} />)}</ul>}</Loaded>
        </section>
        <aside>
          <section>
            <h2>Closing soon</h2>
            <Loaded from={ending}>{(d) => (
              <ul className="mini">{d.internships.slice(0, 4).map((j) => (
                <li key={j.id}><Logo size={36} company={{ id: j.company_id, name: j.company, logo: j.logo }} /><div><Link to={`/internships/${j.id}`}>{j.title}</Link><span>{closing(j.apply_by)}</span></div></li>
              ))}</ul>
            )}</Loaded>
          </section>
          <CheckCertificate />
        </aside>
      </div>

      <section className="band">
        <div className="section-head"><h2>Companies hiring now</h2><Link to="/companies">All companies</Link></div>
        <Loaded from={firms}>{() => <CompanyList companies={hiring} />}</Loaded>
      </section>

      <section className="approval" aria-labelledby="approval-title">
        <div className="approval-in">
          <div>
            <h2 id="approval-title">From application to signed NOC</h2>
            <ol className="stages">{STEPS.map(([title, text]) => <li key={title}><h3>{title}</h3><p>{text}</p></li>)}</ol>
          </div>
          <Triplicate />
        </div>
      </section>

      <section className="band employers">
        <div><h2>Hiring interns?</h2><p>Register once, get verified by the placement office, and read applicants in order of fit.</p></div>
        <Link className="btn" to="/register?as=recruiter">Post an internship</Link>
      </section>
    </>
  );
}
