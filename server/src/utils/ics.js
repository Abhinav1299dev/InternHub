/** One event as an iCalendar file (RFC 5545), which Google Calendar, Outlook and phones can open. */
const stamp = (date) => date.toISOString().replace(/[-:]|\.\d{3}/g, '');
const escape = (text) => text.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');

/** Lines may hold 75 bytes. Longer ones continue on the next line after a space, never inside a character. */
function fold(line) {
  const lines = [''];
  let size = 0;
  for (const char of line) {
    const bytes = Buffer.byteLength(char);
    if (size + bytes > 75) { lines.push(' '); size = 1; }
    lines[lines.length - 1] += char;
    size += bytes;
  }
  return lines.join('\r\n');
}

export function calendarEvent({ uid, revision, updated, start, minutes, title, place, note, cancelled }) {
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//InternHub//Interviews//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`, `SEQUENCE:${revision}`, `DTSTAMP:${stamp(updated)}`,
    `DTSTART:${stamp(start)}`, `DTEND:${stamp(new Date(start.getTime() + minutes * 60_000))}`,
    `SUMMARY:${escape(title)}`, `LOCATION:${escape(place)}`,
    ...(note ? [`DESCRIPTION:${escape(note)}`] : []),
    `STATUS:${cancelled ? 'CANCELLED' : 'CONFIRMED'}`,
    'END:VEVENT', 'END:VCALENDAR', '',
  ].map(fold).join('\r\n');
}
