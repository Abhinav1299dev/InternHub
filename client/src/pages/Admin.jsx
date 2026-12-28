import { useDeferredValue, useState } from 'react';
import { useSession } from '../components/session.jsx';
import { Dialog, Field, Loaded, Problem, useAction, useLoad, useTitle } from '../components/ui.jsx';
import { api } from '../services/api.js';
import { ago, longDate } from '../utils/format.js';

const STATE = { pending: ['Waiting', 'yellow'], verified: ['Verified', 'green'], rejected: ['Rejected', 'red'] };

export function Companies() {
  useTitle('Companies');
  const load = useLoad('/admin/companies');
  const { busy, error, run, fields } = useAction();
  const [rejecting, setRejecting] = useState(null);
  const [note, setNote] = useState('');
  const decide = (id, status) => run(async () => { await api.post(`/admin/companies/${id}/decision`, { status, note }); setRejecting(null); setNote(''); load.reload(); });
  return (
    <>
      <h1>Companies</h1>
      {!rejecting && <Problem error={error} />}
      <Loaded from={load}>{({ companies }) => (
        <div className="scroll"><table>
          <thead><tr><th>Company</th><th>Contact</th><th>Internships</th><th>State</th><th><span className="sr">Decision</span></th></tr></thead>
          <tbody>{companies.map((c) => (
            <tr key={c.id}>
              <td>{c.name}<small>{c.industry}, {c.city}</small>{c.website && <a href={c.website} target="_blank" rel="noreferrer noopener">{c.website.replace(/^https?:\/\//, '')}</a>}</td>
              <td>{c.contact}<small>{c.contact_email}</small></td><td>{c.internships}</td>
              <td><span className={`status ${STATE[c.status][1]}`}>{STATE[c.status][0]}</span>{c.status_note && <small>{c.status_note}</small>}</td>
              <td><div className="actions tight">
                {c.status !== 'verified' && <button className="btn" disabled={busy} onClick={() => decide(c.id, 'verified')}>Verify</button>}
                {c.status !== 'rejected' && <button className="btn danger" disabled={busy} onClick={() => setRejecting(c)}>{c.status === 'verified' ? 'Remove' : 'Reject'}</button>}
              </div></td>
            </tr>
          ))}</tbody>
        </table></div>
      )}</Loaded>
      {rejecting && (
        <Dialog title={`${rejecting.status === 'verified' ? 'Remove' : 'Reject'} ${rejecting.name}`} onClose={() => setRejecting(null)}>
          <form onSubmit={(e) => { e.preventDefault(); decide(rejecting.id, 'rejected'); }}>
            <p>Its internships will be hidden from students. The company will see your reason.</p>
            <Field as="textarea" rows="3" label="Reason" value={note} onChange={(e) => setNote(e.target.value)} error={fields.note} />
            <Problem error={fields.note ? null : error} />
            <div className="actions"><button className="btn danger" disabled={busy}>{rejecting.status === 'verified' ? 'Remove' : 'Reject'}</button><button type="button" className="btn quiet" onClick={() => setRejecting(null)}>Go back</button></div>
          </form>
        </Dialog>
      )}
    </>
  );
}

function AddAccount({ onClose, onDone }) {
  const { meta } = useSession();
  const companies = useLoad('/admin/companies');
  const { busy, error, run, fields } = useAction();
  const [role, setRole] = useState('faculty');
  const submit = (e) => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget));
    run(async () => { await api.post('/admin/accounts', { ...body, role }); onDone(); });
  };
  return (
    <Dialog title="Add an account" onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <Field as="select" label="Role" value={role} onChange={(e) => setRole(e.target.value)}><option value="faculty">Faculty</option><option value="recruiter">Recruiter at an existing company</option></Field>
        <Field label="Full name" name="full_name" error={fields.full_name} />
        <Field label="Email" name="email" type="email" error={fields.email} />
        {role === 'faculty'
          ? <Field key="d" as="select" label="Department" name="department_id" error={fields.department_id}>{meta.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</Field>
          : <Field key="c" as="select" label="Company" name="company_id" error={fields.company_id}>{companies.data?.companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Field>}
        <Field label="Designation" name="designation" />
        <Field label="First password" name="password" type="password" autoComplete="new-password" hint="Give it to them in person. They can change it from their profile." error={fields.password} />
        <Problem error={Object.keys(fields).length ? null : error} />
        <div className="actions"><button className="btn" disabled={busy}>Add account</button><button type="button" className="btn quiet" onClick={onClose}>Cancel</button></div>
      </form>
    </Dialog>
  );
}

function SetPassword({ person, onClose }) {
  const { busy, error, run, fields } = useAction();
  const [done, setDone] = useState(false);
  const submit = (e) => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget));
    run(async () => { await api.post(`/admin/users/${person.id}/password`, body); setDone(true); });
  };
  return (
    <Dialog title={`New password for ${person.full_name}`} onClose={onClose}>
      {done ? <><p>The new password is set. {person.full_name} is logged out everywhere and can log in with it now.</p><div className="actions"><button className="btn" onClick={onClose}>Close</button></div></> : (
        <form onSubmit={submit} noValidate>
          <p>Check who is asking before you do this.</p>
          <Field label="New password" name="password" type="password" autoComplete="new-password" hint="Give it to them in person. They can change it from their profile." error={fields.password} />
          <Problem error={fields.password ? null : error} />
          <div className="actions"><button className="btn" disabled={busy}>Set password</button><button type="button" className="btn quiet" onClick={onClose}>Go back</button></div>
        </form>
      )}
    </Dialog>
  );
}

const ROLES = { student: 'Student', recruiter: 'Recruiter', faculty: 'Faculty', admin: 'Placement office' };

export function People() {
  useTitle('People');
  const { user: me } = useSession();
  const [q, setQ] = useState('');
  const [role, setRole] = useState('');
  const [adding, setAdding] = useState(false);
  const [resetting, setResetting] = useState(null);
  const load = useLoad(`/admin/users?${new URLSearchParams({ q: useDeferredValue(q), role })}`);
  const { busy, error, run } = useAction();
  const setStatus = (id, status) => run(async () => { await api.post(`/admin/users/${id}/status`, { status }); load.reload(); });
  return (
    <>
      <div className="title-row"><h1>People</h1><button className="btn" onClick={() => setAdding(true)}>Add an account</button></div>
      <div className="filters">
        <label>Name or email<input value={q} onChange={(e) => setQ(e.target.value)} /></label>
        <label>Role<select value={role} onChange={(e) => setRole(e.target.value)}><option value="">Everyone</option>{Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      </div>
      <Problem error={error} />
      <Loaded from={load}>{({ users }) => (
        <div className="scroll"><table>
          <thead><tr><th>Name</th><th>Role</th><th>Belongs to</th><th>Last login</th><th><span className="sr">Access</span></th></tr></thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>{u.full_name}<small>{u.email}</small></td><td>{ROLES[u.role]}</td><td>{u.belongs_to}</td><td>{u.last_login_at ? ago(u.last_login_at) : 'Never'}</td>
                <td><div className="actions tight">
                  {u.role !== 'admin' && u.status === 'active' && <button className="btn quiet" onClick={() => setResetting(u)}>Set password</button>}
                  {u.id !== me.id && (u.status === 'active'
                    ? <button className="btn danger" disabled={busy} onClick={() => setStatus(u.id, 'suspended')}>Suspend</button>
                    : <button className="btn quiet" disabled={busy} onClick={() => setStatus(u.id, 'active')}>Restore access</button>)}
                </div></td>
              </tr>
            ))}
            {!users.length && <tr><td colSpan="5">No one matches this search.</td></tr>}
          </tbody>
        </table></div>
      )}</Loaded>
      {resetting && <SetPassword person={resetting} onClose={() => setResetting(null)} />}
      {adding && <AddAccount onClose={() => setAdding(false)} onDone={() => { setAdding(false); load.reload(); }} />}
    </>
  );
}

export function Activity() {
  useTitle('Activity log');
  const load = useLoad('/admin/audit');
  return (
    <>
      <h1>Activity log</h1>
      <p className="sub">Verifications, certificates and account changes. The last 100 entries.</p>
      <Loaded from={load}>{({ entries }) => (
        <ol className="history">{entries.map((e) => <li key={e.id}><strong>{e.action}</strong><span>{e.actor}, {longDate(e.created_at)}</span>{e.detail && <p>{e.detail}</p>}</li>)}</ol>
      )}</Loaded>
    </>
  );
}
