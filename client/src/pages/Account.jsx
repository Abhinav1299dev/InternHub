import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useSession } from '../components/session.jsx';
import { Field, Problem, useAction, useTitle } from '../components/ui.jsx';
import { api } from '../services/api.js';

// Only ever go to a page on this site, whatever ?next= says.
const safeNext = (next) => (next && /^\/(?![/\\])/.test(next) ? next : '/dashboard');

export function Login() {
  useTitle('Log in');
  const { user, setUser, meta } = useSession();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { busy, error, run, fields } = useAction();
  const next = safeNext(params.get('next'));
  if (user) return <Navigate to={next} replace />;
  const enter = (promise) => run(async () => { const d = await promise(); setUser(d.user); navigate(next, { replace: true }); });
  return (
    <div className="account">
      <form onSubmit={(e) => { e.preventDefault(); const body = Object.fromEntries(new FormData(e.currentTarget)); enter(() => api.post('/auth/login', body)); }} noValidate>
        <h1>Log in</h1>
        <Field label="Email" name="email" type="email" autoComplete="username" required error={fields.email} />
        <Field label="Password" name="password" type="password" autoComplete="current-password" required error={fields.password} />
        <Problem error={Object.keys(fields).length ? null : error} />
        <button className="btn" disabled={busy}>Log in</button>
        <p>New here? <Link to="/register">Create an account</Link></p>
        <p className="hint">Faculty accounts are created by the placement office.</p>
      </form>
      {meta.demo && (
        <section className="demo">
          <h2>Try a demo account</h2>
          <p>No password needed. The people and companies are made up.</p>
          <ul>
            {[['student', 'Student', 'Search, apply and send weekly reports'], ['recruiter', 'Recruiter', 'Post internships and review applicants'], ['faculty', 'Faculty', 'Approve offers and issue NOCs'], ['admin', 'Placement office', 'Verify companies and see placements']].map(([role, label, text]) => (
              <li key={role}><button disabled={busy} onClick={() => enter(() => api.post('/auth/demo', { role }))}><strong>{label}</strong><span>{text}</span></button></li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

export function Register() {
  useTitle('Create account');
  const { user, setUser, meta } = useSession();
  const [params, setParams] = useSearchParams();
  const role = params.get('as') === 'recruiter' ? 'recruiter' : 'student';
  const { busy, error, run, fields } = useAction();
  const [home, setHome] = useState('/dashboard');
  if (user) return <Navigate to={home} replace />;
  const submit = (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget));
    const { name, industry, city, website, ...rest } = f;
    const body = role === 'student' ? { role, ...rest } : { role, ...rest, company: { name, industry, city, website } };
    run(async () => { const d = await api.post('/auth/register', body); if (role === 'student') setHome('/profile'); setUser(d.user); });
  };
  return (
    <div className="account">
      <form onSubmit={submit} noValidate>
        <h1>Create your account</h1>
        <div className="switch" role="group" aria-label="Account type">
          <button type="button" aria-pressed={role === 'student'} onClick={() => setParams({})}>I am a student</button>
          <button type="button" aria-pressed={role === 'recruiter'} onClick={() => setParams({ as: 'recruiter' })}>I am hiring</button>
        </div>
        <Field label="Full name" name="full_name" autoComplete="name" error={fields.full_name} />
        <Field label={role === 'student' ? 'College email' : 'Work email'} name="email" type="email" autoComplete="email" error={fields.email} />
        <Field label="Password" name="password" type="password" autoComplete="new-password" hint="At least 10 characters." error={fields.password} />
        {role === 'student' ? (
          <>
            <Field as="select" label="Department" name="department_id" defaultValue="" error={fields.department_id}>
              <option value="">Choose your department</option>
              {meta.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </Field>
            <div className="pair">
              <Field label="Roll number" name="roll_no" error={fields.roll_no} />
              <Field label="Graduation year" name="grad_year" inputMode="numeric" placeholder="2027" error={fields.grad_year} />
            </div>
          </>
        ) : (
          <>
            <Field label="Company name" name="name" autoComplete="organization" error={fields['company.name']} />
            <div className="pair">
              <Field label="Industry" name="industry" error={fields['company.industry']} />
              <Field label="City" name="city" error={fields['company.city']} />
            </div>
            <Field label="Website" name="website" type="url" placeholder="https://" hint="The placement office uses this to verify your company." error={fields['company.website']} />
          </>
        )}
        <Problem error={error} />
        <button className="btn" disabled={busy}>{busy ? 'Creating…' : 'Create account'}</button>
        <p>Already registered? <Link to="/login">Log in</Link></p>
      </form>
    </div>
  );
}
