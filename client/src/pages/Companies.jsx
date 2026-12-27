import { Link, useParams } from 'react-router-dom';
import { useSession } from '../components/session.jsx';
import { JobRow, Loaded, Logo, useLoad, useTitle } from '../components/ui.jsx';
import { plural } from '../utils/format.js';

export function CompanyList({ companies }) {
  return (
    <ul className="companies">{companies.map((c) => (
      <li key={c.id}>
        <Logo company={c} />
        <div><h3><Link to={`/companies/${c.id}`}>{c.name}</Link></h3><p>{c.industry}, {c.city}</p><p className="open-count">{c.open_count ? plural(c.open_count, 'open internship') : 'Not hiring right now'}</p></div>
      </li>
    ))}</ul>
  );
}

export function Companies() {
  useTitle('Companies');
  const load = useLoad('/companies');
  return (
    <div className="page">
      <h1>Companies</h1>
      <p className="sub">Every company here was checked by the placement office before it could post.</p>
      <Loaded from={load}>{(d) => <CompanyList companies={d.companies} />}</Loaded>
    </div>
  );
}

export function Company() {
  const { id } = useParams();
  const { meta } = useSession();
  const load = useLoad(`/companies/${id}`);
  const c = load.data?.company;
  useTitle(c?.name ?? 'Company');
  return (
    <div className="page">
      <p className="back"><Link to="/companies">Companies</Link></p>
      <Loaded from={load}>{({ internships }) => (
        <>
          <header className="job-head"><Logo company={c} size={72} /><div><h1>{c.name}</h1><p className="sub">{c.industry}, {c.city}</p></div></header>
          <div className="detail">
            <div>
              {c.about && <><h2>About</h2><p className="prose">{c.about}</p></>}
              <h2>Open internships</h2>
              {internships.length ? <ul className="jobs">{internships.map((j) => <JobRow key={j.id} job={j} />)}</ul> : <p className="sub">{c.name} has no open internships right now.</p>}
            </div>
            <dl className="facts">
              <div><dt>Industry</dt><dd>{c.industry}</dd></div>
              <div><dt>Main office</dt><dd>{c.city}</dd></div>
              {c.founded && <div><dt>Founded</dt><dd>{c.founded}</dd></div>}
              {c.team_size && <div><dt>Team</dt><dd>{c.team_size} people</dd></div>}
              {/* Demo companies have ".example" addresses that lead nowhere, so they are not links. */}
              {c.website && !meta.demo && <div><dt>Website</dt><dd><a href={c.website} target="_blank" rel="noreferrer noopener">{c.website.replace(/^https?:\/\//, '')}</a></dd></div>}
            </dl>
          </div>
        </>
      )}</Loaded>
    </div>
  );
}
