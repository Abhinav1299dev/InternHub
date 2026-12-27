import { Link } from 'react-router-dom';
import { Empty, JobRow, Loaded, useLoad, useTitle } from '../components/ui.jsx';

export function Saved() {
  useTitle('Saved');
  const list = useLoad('/internships/saved');
  return (
    <>
      <h1>Saved internships</h1>
      <Loaded from={list}>{(d) => (d.internships.length
        ? <ul className="jobs">{d.internships.map((j) => <JobRow key={j.id} job={j} />)}</ul>
        : <Empty title="You have not saved anything"><p>Use the bookmark on an internship to keep it here.</p><Link className="btn" to="/internships">Find internships</Link></Empty>)}</Loaded>
    </>
  );
}
