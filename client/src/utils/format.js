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
