import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Loaded, Status, useLoad, useTitle } from '../components/ui.jsx';

export function Students() {
  useTitle('Students');
  const load = useLoad('/faculty/students');
  const [q, setQ] = useState('');
  return (
    <>
      <h1>Students</h1>
      <div className="filters"><label>Name or roll number<input value={q} onChange={(e) => setQ(e.target.value)} /></label></div>
      <Loaded from={load}>{({ students }) => {
        const rows = students.filter((s) => `${s.full_name} ${s.roll_no}`.toLowerCase().includes(q.trim().toLowerCase()));
        return (
          <div className="scroll"><table>
            <thead><tr><th>Student</th><th>Class of</th><th>CGPA</th><th>Applications</th><th>Internship</th><th>Reports</th></tr></thead>
            <tbody>
              {rows.map((s) => (
                <tr key={s.id}>
                  <td>{s.full_name}<small>{s.roll_no}</small></td><td>{s.grad_year}</td><td>{s.cgpa ?? 'Not given'}</td><td>{s.applications}</td>
                  <td>{s.application_id ? <><Link to={`/applications/${s.application_id}`}>{s.title}</Link><small>{s.company}</small><Status value={s.status} /></> : 'None yet'}</td>
                  <td>{['approved', 'completed'].includes(s.status) ? `${s.reports} of ${s.duration_weeks}` : ''}{s.to_review > 0 && <small>{s.to_review} to read</small>}</td>
                </tr>
              ))}
              {!rows.length && <tr><td colSpan="6">No student matches “{q}”.</td></tr>}
            </tbody>
          </table></div>
        );
      }}</Loaded>
    </>
  );
}
