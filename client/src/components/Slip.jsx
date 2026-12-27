/** The No Objection Certificate, drawn as the triplicate form it replaces. */
const SIGNATURES = {
  student: 'M5 31V10l9 15 9-16v21c4 1 7-3 7-6s-5-3-5 1 5 6 9 3 6-6 5-7-6 2-3 5 7 0 9-3 1 7 4 6 5-6 8-6 2 6 5 6 8-3 16-5',
  company: 'M22 9C16 3 6 8 10 15s14 6 11 14S6 35 5 29M27 31c1-6 3-10 5-10s0 4 3 4 5-2 7-2M44 31 50 7c3-5 9-2 6 5s-9 8-9 8 7 3 11 11M12 37c26-5 50-5 82-9',
  faculty: 'M4 34C14 26 22 12 25 4c0 10 1 20 4 28M11 24c10-3 20-3 26-1M41 33 47 8l8 19L65 6l3 26c4 0 6-9 9-9s-1 8 3 8 7-5 14-6',
};

export function Signature({ who, name, role, order }) {
  return (
    <div className="signature" style={{ '--order': order }}>
      <svg viewBox="0 0 100 40" aria-hidden="true"><path pathLength="1" d={SIGNATURES[who]} /></svg>
      <strong>{name}</strong>
      <span>{role}</span>
    </div>
  );
}

export function Stamp({ department }) {
  return (
    <svg className="stamp" viewBox="0 0 140 140" role="img" aria-label="Approved by the department">
      <defs><path id="ring" d="M70 70m-49 0a49 49 0 1 1 98 0a49 49 0 1 1-98 0" /></defs>
      <circle cx="70" cy="70" r="65" /><circle cx="70" cy="70" r="39" />
      <text className="stamp-ring"><textPath href="#ring" textLength="296">{department}</textPath></text>
      <text x="70" y="67" textAnchor="middle" className="stamp-word">No</text>
      <text x="70" y="85" textAnchor="middle" className="stamp-word">objection</text>
    </svg>
  );
}
