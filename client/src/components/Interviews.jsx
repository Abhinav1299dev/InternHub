import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api.js';
import { MEET, REPLY, localInput, timeRange } from '../utils/format.js';
import { Dialog, Field, Problem, useAction } from './ui.jsx';

const over = (v) => new Date(v.starts_at).getTime() + v.minutes * 60_000 < Date.now();
const coming = (v) => v.status === 'scheduled' && new Date(v.starts_at) > new Date();

function state(v) {
  if (v.status === 'cancelled') return ['Cancelled', 'muted'];
  if (over(v)) return ['Past', 'muted'];
  return [REPLY[v.reply].label, REPLY[v.reply].tone];
}
const State = ({ of }) => { const [label, tone] = state(of); return <span className={`status ${tone}`}>{label}</span>; };

const PLACE = {
  online: { label: 'Meeting link', placeholder: 'https://', type: 'url' },
  onsite: { label: 'Address', placeholder: '', type: 'text' },
  phone: { label: 'Phone number', placeholder: '', type: 'tel' },
};

function InterviewForm({ app, interview, onClose, onDone }) {
  const { busy, error, run, fields } = useAction();
  const [mode, setMode] = useState(interview?.mode ?? 'online');
  const submit = (e) => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget));
    // The input holds this person's own local time. Send the exact moment.
    body.starts_at = body.starts_at ? new Date(body.starts_at).toISOString() : '';
    run(async () => {
      if (interview) await api.put(`/interviews/${interview.id}`, body); else await api.post(`/applications/${app.id}/interviews`, body);
      onDone();
    });
  };
  return (
    <Dialog title={interview ? 'Change interview' : `Invite ${app.student} to an interview`} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        {interview && <p>{app.student} will be asked to confirm again.</p>}
        <div className="pair">
          <Field label="Date and time" name="starts_at" type="datetime-local" min={localInput(new Date())} defaultValue={interview && localInput(interview.starts_at)} hint="In your time zone" error={fields.starts_at} />
          <Field label="Length in minutes" name="minutes" type="number" min="10" max="240" step="5" defaultValue={interview?.minutes ?? 30} error={fields.minutes} />
        </div>
        <Field as="select" label="How you will meet" name="mode" value={mode} onChange={(e) => setMode(e.target.value)} error={fields.mode}>{Object.entries(MEET).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Field>
        <Field key={mode} label={PLACE[mode].label} name="place" type={PLACE[mode].type} placeholder={PLACE[mode].placeholder} defaultValue={interview?.mode === mode ? interview.place : ''} error={fields.place} />
        <Field as="textarea" rows="3" label="What to prepare (optional)" name="note" defaultValue={interview?.note ?? ''} error={fields.note} />
        <Problem error={Object.keys(fields).length ? null : error} />
        <div className="actions"><button className="btn" disabled={busy}>{interview ? 'Save changes' : 'Send invitation'}</button><button type="button" className="btn quiet" onClick={onClose}>Go back</button></div>
      </form>
    </Dialog>
  );
}

/** One question with a text box: why it is cancelled, or when the student is free. */
function AskDialog({ title, text, label, button, danger, field, send, onClose, onDone }) {
  const { busy, error, run, fields } = useAction();
  const [value, setValue] = useState('');
  return (
    <Dialog title={title} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); run(async () => { await send(value); onDone(); }); }}>
        <p>{text}</p>
        <Field as="textarea" rows="3" label={label} value={value} onChange={(e) => setValue(e.target.value)} error={fields[field]} />
        <Problem error={fields[field] ? null : error} />
        <div className="actions"><button className={`btn${danger ? ' danger' : ''}`} disabled={busy}>{button}</button><button type="button" className="btn quiet" onClick={onClose}>Go back</button></div>
      </form>
    </Dialog>
  );
}

function Where({ of: v }) {
  if (!v.place) return MEET[v.mode];
  if (v.mode === 'online') return <>Online, <a href={v.place} target="_blank" rel="noreferrer noopener">open the meeting link</a></>;
  if (v.mode === 'phone') return `By phone, ${v.place}`;
  return v.place;
}

export function Interviews({ app, role, reload }) {
  const { busy, error, run } = useAction();
  const [open, setOpen] = useState(null); // { what: 'new' | 'change' | 'cancel' | 'new_time', interview }
  const canInvite = role === 'recruiter' && ['under_review', 'shortlisted'].includes(app.status);
  if (!app.interviews.length && !canInvite) return null;
  const close = () => setOpen(null);
  const done = () => { close(); reload(); };
  const confirm = (v) => run(async () => { await api.post(`/interviews/${v.id}/reply`, { reply: 'confirmed' }); reload(); });
  return (
    <section>
      <div className="section-head"><h2>Interviews</h2>{canInvite && <button className={app.interviews.some(coming) ? 'btn quiet' : 'btn'} onClick={() => setOpen({ what: 'new' })}>Invite to an interview</button>}</div>
      <Problem error={error} />
      {!app.interviews.length && <p>None arranged yet.</p>}
      {app.interviews.map((v) => (
        <article key={v.id} className={`interview${coming(v) ? '' : ' past'}`}>
          <div className="title-row"><h3><time dateTime={v.starts_at}>{timeRange(v.starts_at, v.minutes)}</time></h3><State of={v} /></div>
          <p><Where of={v} /></p>
          {v.note && <p className="prose">{v.note}</p>}
          {v.cancel_reason && <p>Reason: {v.cancel_reason}</p>}
          {v.reply_note && <blockquote>{v.reply_note}<cite>{role === 'student' ? 'You' : app.student}</cite></blockquote>}
          {coming(v) && ['student', 'recruiter'].includes(role) && (
            <div className="actions">
              {role === 'student' && v.reply !== 'confirmed' && <button className="btn" disabled={busy} onClick={() => confirm(v)}>Confirm</button>}
              {role === 'student' && v.reply !== 'new_time' && <button className="btn quiet" onClick={() => setOpen({ what: 'new_time', interview: v })}>Ask for another time</button>}
              {role === 'recruiter' && <button className="btn quiet" onClick={() => setOpen({ what: 'change', interview: v })}>Change</button>}
              {role === 'recruiter' && <button className="btn danger" onClick={() => setOpen({ what: 'cancel', interview: v })}>Cancel interview</button>}
              <a href={`/api/interviews/${v.id}/calendar.ics`}>Add to calendar</a>
            </div>
          )}
        </article>
      ))}
      {['new', 'change'].includes(open?.what) && <InterviewForm app={app} interview={open.interview} onClose={close} onDone={done} />}
      {open?.what === 'cancel' && (
        <AskDialog title="Cancel interview" text="The student will be told. You can arrange another one later." label="Reason (optional)" button="Cancel interview" danger field="reason"
          send={(reason) => api.post(`/interviews/${open.interview.id}/cancel`, { reason })} onClose={close} onDone={done} />
      )}
      {open?.what === 'new_time' && (
        <AskDialog title="Ask for another time" text={`${app.company} will see your message and can change the time.`} label="When are you free?" button="Send" field="note"
          send={(note) => api.post(`/interviews/${open.interview.id}/reply`, { reply: 'new_time', note })} onClose={close} onDone={done} />
      )}
    </section>
  );
}

/** For the overview pages: what is coming up, soonest first. */
export function ComingInterviews({ interviews, role }) {
  if (!interviews.length) return null;
  return (
    <section>
      <h2>Upcoming interviews</h2>
      <ul className="lines">{interviews.map((v) => (
        <li key={v.id}>
          <div><Link to={`/applications/${v.application_id}`}>{role === 'student' ? v.company : v.student}</Link><small>{timeRange(v.starts_at, v.minutes)}, {v.title}</small></div>
          <State of={v} />
        </li>
      ))}</ul>
    </section>
  );
}
