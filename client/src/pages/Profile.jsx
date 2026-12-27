import { useEffect, useState } from 'react';
import { useSession } from '../components/session.jsx';
import { Field, Loaded, Logo, Problem, SkillPicker, useAction, useLoad, useTitle } from '../components/ui.jsx';
import { api } from '../services/api.js';
import { MODES, longDate } from '../utils/format.js';

function Resume({ profile, onSkills, reload }) {
  const { busy, error, run } = useAction();
  const [result, setResult] = useState(null);
  const send = (e) => {
    const [file] = e.target.files;
    e.target.value = '';
    if (!file) return;
    const body = new FormData();
    body.append('resume', file);
    run(async () => { setResult(await api.post('/users/resume', body)); reload(); });
  };
  const fresh = result?.found.filter((s) => !profile.skills.includes(s)) ?? [];
  return (
    <section className="panel">
      <h2>Résumé</h2>
      {profile.resume
        ? <p><a href={`/api/users/${profile.id}/resume`} target="_blank" rel="noreferrer">{profile.resume.filename}</a>, uploaded {longDate(profile.resume.uploaded_at)}</p>
        : <p>Upload a PDF up to 2 MB. You need one before you can apply.</p>}
      <label className={`btn quiet file${busy ? ' busy' : ''}`}>{busy ? 'Reading your résumé…' : profile.resume ? 'Replace PDF' : 'Upload PDF'}<input type="file" accept="application/pdf" disabled={busy} onChange={send} /></label>
      <Problem error={error} />
      {result && !result.readable && <p className="notice">Your PDF was saved, but it has no readable text, so no skills could be found in it. Recruiters can still open it.</p>}
      {fresh.length > 0 && (
        <div className="notice good"><p>Found in your résumé: <strong>{fresh.join(', ')}</strong></p><button type="button" className="btn" onClick={() => { onSkills(fresh); setResult(null); }}>Add these skills</button></div>
      )}
    </section>
  );
}

function CompanyLogo({ profile, reload }) {
  const { busy, error, run } = useAction();
  const send = (e) => {
    const [file] = e.target.files;
    e.target.value = '';
    if (!file) return;
    const body = new FormData();
    body.append('logo', file);
    run(async () => { await api.post('/companies/logo', body); reload(); });
  };
  return (
    <section className="panel logo-panel">
      <Logo size={72} company={{ id: profile.company_id, name: profile.company, logo: profile.logo }} />
      <div>
        <h2>Company logo</h2>
        <p>A square PNG, JPEG or WebP image up to 300 KB.</p>
        <label className="btn quiet file">{busy ? 'Uploading…' : profile.logo ? 'Replace logo' : 'Upload logo'}<input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={send} /></label>
        <Problem error={error} />
      </div>
    </section>
  );
}

function Form({ initial, reload }) {
  const { user, setUser, meta } = useSession();
  const { busy, error, run, fields } = useAction();
  const [p, setP] = useState(initial);
  const [saved, setSaved] = useState(false);
  useEffect(() => { setP((old) => ({ ...old, resume: initial.resume, logo: initial.logo })); }, [initial.resume, initial.logo]);
  const set = (key, value) => { setSaved(false); setP((old) => ({ ...old, [key]: value })); };
  const bind = (key) => ({ value: p[key] ?? '', onChange: (e) => set(key, e.target.value), error: fields[key] });
  const submit = (e) => {
    e.preventDefault();
    run(async () => { const d = await api.put('/users/profile', p); setP(d.profile); setUser({ ...user, full_name: d.profile.full_name }); setSaved(true); });
  };
  return (
    <>
      {user.role === 'student' && <Resume profile={p} reload={reload} onSkills={(more) => set('skills', [...new Set([...p.skills, ...more])])} />}
      {user.role === 'recruiter' && <CompanyLogo profile={p} reload={reload} />}
      <form className="panel" onSubmit={submit} noValidate>
        <h2>{user.role === 'recruiter' ? p.company : 'Your details'}</h2>
        <div className="grid">
          <Field label="Full name" {...bind('full_name')} />
          <Field label="Email" value={p.email} readOnly />
          {user.role === 'student' && (
            <>
              <Field label="Roll number" value={`${p.roll_no}, ${p.department}`} readOnly />
              <Field label="CGPA" inputMode="decimal" {...bind('cgpa')} hint="Out of 10." />
              <Field label="Phone" type="tel" autoComplete="tel" {...bind('phone')} />
              <Field label="Preferred city" {...bind('preferred_city')} />
              <Field as="select" label="Preferred way of working" {...bind('preferred_mode')}><option value="">No preference</option>{Object.entries(MODES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Field>
              <Field wide label="One line about you" maxLength={120} {...bind('headline')} hint="For example: Android apps for small shops" />
              <Field wide as="textarea" rows="4" label="About your work" {...bind('bio')} />
              <SkillPicker label="Skills" all={meta.skills} value={p.skills} onChange={(v) => set('skills', v)} error={fields.skills} />
              <label className="tick"><input type="checkbox" checked={p.discoverable} onChange={(e) => set('discoverable', e.target.checked)} /><span>Let verified companies find me before I apply<small>They see your name, department, one-line summary and matching skills. Never your email, phone or résumé.</small></span></label>
            </>
          )}
          {user.role === 'recruiter' && (
            <>
              <Field label="Your role" {...bind('designation')} />
              <Field label="City" {...bind('city')} />
              <Field label="Founded" inputMode="numeric" {...bind('founded')} />
              <Field as="select" label="Team size" {...bind('team_size')}><option value="">Not stated</option>{['1 to 10', '11 to 50', '51 to 200', '201 to 1,000', 'Over 1,000'].map((x) => <option key={x}>{x}</option>)}</Field>
              <Field label="Website" type="url" {...bind('website')} />
              <Field wide as="textarea" rows="5" label="About the company" {...bind('about')} hint="Shown on your company page and every internship you post." />
            </>
          )}
          {user.role === 'faculty' && <><Field label="Department" value={p.department} readOnly /><Field label="Designation" {...bind('designation')} hint="Printed on the certificates you issue." /></>}
        </div>
        <Problem error={error} />
        <div className="actions"><button className="btn" disabled={busy}>{busy ? 'Saving…' : 'Save profile'}</button>{saved && <span role="status">Profile saved</span>}</div>
      </form>
    </>
  );
}

function Password() {
  const { busy, error, run, fields } = useAction();
  const [done, setDone] = useState(false);
  const submit = (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    setDone(false);
    run(async () => { await api.post('/auth/password', Object.fromEntries(new FormData(form))); form.reset(); setDone(true); });
  };
  return (
    <form className="panel" onSubmit={submit} noValidate>
      <h2>Change password</h2>
      <div className="grid">
        <Field label="Current password" type="password" name="current" autoComplete="current-password" error={fields.current} />
        <Field label="New password" type="password" name="next" autoComplete="new-password" hint="At least 10 characters." error={fields.next} />
      </div>
      <Problem error={Object.keys(fields).length ? null : error} />
      <div className="actions"><button className="btn quiet" disabled={busy}>Change password</button>{done && <span role="status">Password changed. Other devices are logged out.</span>}</div>
    </form>
  );
}

export function Profile() {
  useTitle('Profile');
  const load = useLoad('/users/profile');
  return <><h1>Profile</h1><Loaded from={load}>{(d) => <Form initial={d.profile} reload={load.reload} />}</Loaded><Password /></>;
}
