const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const dayMonth = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' });
const fullDate = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });

// A bare YYYY-MM-DD is read as local midnight, so it never shows as the day before.
const toDate = (v) => (typeof v === 'string' && v.length === 10 ? new Date(`${v}T00:00:00`) : new Date(v));

export const money = (n) => (n > 0 ? `${rupees.format(n)} a month` : 'Unpaid');
export const shortDate = (v) => dayMonth.format(toDate(v));
export const longDate = (v) => fullDate.format(toDate(v));
export const MODES = { onsite: 'On site', hybrid: 'Hybrid', remote: 'Remote' };
export const FIELDS = { software: 'Software', data: 'Data and AI', electronics: 'Electronics', mechanical: 'Mechanical', design: 'Design', business: 'Business' };
export const place = (job) => (job.mode === 'remote' ? 'Remote' : `${job.city}, ${MODES[job.mode].toLowerCase()}`);
export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function daysUntil(v, now = new Date()) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((toDate(v) - today) / 86400_000);
}
export function closing(v, now) {
  const d = daysUntil(v, now);
  if (d < 0) return `Closed ${shortDate(v)}`;
  if (d === 0) return 'Closes today';
  if (d === 1) return 'Closes tomorrow';
  return d <= 7 ? `Closes in ${d} days` : `Apply by ${shortDate(v)}`;
}
export const initials = (name) => name.replace(/^(Dr|Prof)\.\s+/, '').split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
export function ago(v, now = new Date()) {
  const minutes = Math.floor((now - new Date(v)) / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 1440) return `${plural(Math.floor(minutes / 60), 'hour')} ago`;
  if (minutes < 10_080) return `${plural(Math.floor(minutes / 1440), 'day')} ago`;
  return shortDate(v);
}

export const STATUS = {
  applied: { label: 'Applied', tone: 'plain' },
  under_review: { label: 'Under review', tone: 'plain' },
  shortlisted: { label: 'Shortlisted', tone: 'yellow' },
  offered: { label: 'Offer made', tone: 'yellow' },
  accepted: { label: 'Waiting for NOC', tone: 'pink' },
  approved: { label: 'NOC issued', tone: 'green' },
  completed: { label: 'Completed', tone: 'green' },
  rejected: { label: 'Not selected', tone: 'muted' },
  withdrawn: { label: 'Withdrawn', tone: 'muted' },
  declined: { label: 'Not approved', tone: 'red' },
};
export const PATH = ['applied', 'under_review', 'shortlisted', 'offered', 'accepted', 'approved', 'completed'];
export const ACTIONS = {
  under_review: 'Start review', shortlisted: 'Shortlist', offered: 'Make offer', rejected: 'Reject', accepted: 'Accept offer',
  approved: 'Approve and issue NOC', declined: 'Do not approve', completed: 'Mark complete', withdrawn: 'Withdraw',
};

const dayAndTime = new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true });
const clock = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true });
/** "Tue, 5 Jan, 3:00 pm to 3:45 pm" in the time zone of whoever is reading. */
export const timeRange = (start, minutes) => `${dayAndTime.format(new Date(start))} to ${clock.format(new Date(new Date(start).getTime() + minutes * 60_000))}`;

/** The value a datetime-local input needs: local time, without a zone. */
export function localInput(v) {
  const d = new Date(v);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

export const MEET = { online: 'Online', onsite: 'In person', phone: 'By phone' };
export const REPLY = {
  waiting: { label: 'Waiting for reply', tone: 'yellow' },
  confirmed: { label: 'Confirmed', tone: 'green' },
  new_time: { label: 'Another time asked', tone: 'pink' },
};
