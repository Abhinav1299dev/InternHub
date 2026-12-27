/**
 * Internship matching.
 *
 * The score is a plain weighted sum, so every point can be explained to the student and checked by
 * the placement office. CGPA is a yes/no eligibility rule, never part of the score, and nothing about
 * a student's name, gender, department or college is used.
 *
 *   60  required skills the student has
 *   10  good-to-have skills the student has
 *   20  how closely their résumé and profile read like the description (TF-IDF cosine)
 *   10  preferred city and way of working
 */
export const WEIGHTS = { required: 60, optional: 10, text: 20, preference: 10 };

const FULL_TEXT_MARKS = 0.2;

const STOP = new Set(('a an and are as at be by for from has have in into is it its of on or our that the their this to we ' +
  'will with you your work working team intern internship student college project projects using use used').split(' '));

export const tokens = (text) =>
  (text.toLowerCase().match(/[\p{L}][\p{L}\p{N}+#.]*[\p{L}\p{N}+#]|[\p{L}]/gu) ?? []).filter((t) => t.length > 1 && !STOP.has(t));

const counts = (list) => list.reduce((m, t) => m.set(t, (m.get(t) ?? 0) + 1), new Map());

/** Inverse document frequency over all open descriptions: rare words say more than common ones. */
export function buildIdf(texts) {
  const df = new Map();
  for (const t of texts) for (const w of new Set(tokens(t))) df.set(w, (df.get(w) ?? 0) + 1);
  return (w) => Math.log((1 + texts.length) / (1 + (df.get(w) ?? 0))) + 1;
}

export function similarity(a, b, idf) {
  const [ca, cb] = [counts(tokens(a)), counts(tokens(b))];
  if (!ca.size || !cb.size) return 0;
  const weigh = (c) => new Map([...c].map(([w, n]) => [w, (1 + Math.log(n)) * idf(w)]));
  const [wa, wb] = [weigh(ca), weigh(cb)];
  const norm = (m) => Math.sqrt([...m.values()].reduce((s, v) => s + v * v, 0));
  let dot = 0;
  for (const [w, v] of wa) dot += v * (wb.get(w) ?? 0);
  return dot / (norm(wa) * norm(wb));
}

/**
 * @param student {{skills: string[], text: string, cgpa: number|null, preferred_mode: string|null, preferred_city: string|null}}
 * @param job     {{required: string[], optional: string[], description: string, title: string, min_cgpa: number, mode: string, city: string}}
 */
export function scoreMatch(student, job, idf) {
  const has = new Set(student.skills.map((s) => s.toLowerCase()));
  const split = (list) => ({ matched: list.filter((s) => has.has(s.toLowerCase())), missing: list.filter((s) => !has.has(s.toLowerCase())) });
  const required = split(job.required);
  const optional = split(job.optional);
  const share = (part, all) => (all.length ? part.matched.length / all.length : null);

  // With no good-to-have skills listed, those points go to the required ones.
  const optionalShare = share(optional, job.optional);
  const requiredWeight = WEIGHTS.required + (optionalShare === null ? WEIGHTS.optional : 0);
  // Most of a résumé is about other things, so even a good fit has a low cosine. Across the demo data the
  // ninetieth-percentile pair is 0.06 and the closest is 0.16. Refit this once there are real résumés to measure.
  const textShare = Math.min(1, similarity(student.text, `${job.title} ${job.description}`, idf) / FULL_TEXT_MARKS);

  const wants = [];
  if (student.preferred_mode) wants.push(student.preferred_mode === job.mode);
  if (student.preferred_city) wants.push(job.mode === 'remote' || student.preferred_city.toLowerCase() === job.city.toLowerCase());
  const preferenceShare = wants.length ? wants.filter(Boolean).length / wants.length : 0.5;

  const parts = {
    required: Math.round(requiredWeight * (share(required, job.required) ?? 0)),
    optional: Math.round(WEIGHTS.optional * (optionalShare ?? 0)),
    text: Math.round(WEIGHTS.text * textShare),
    preference: Math.round(WEIGHTS.preference * preferenceShare),
  };
  return {
    score: Object.values(parts).reduce((a, b) => a + b, 0),
    parts,
    matched: [...required.matched, ...optional.matched],
    missing: required.missing,
    eligible: job.min_cgpa === 0 || (student.cgpa !== null && student.cgpa >= job.min_cgpa),
  };
}
