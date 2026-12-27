import { many } from '../config/db.js';
import { buildIdf } from './matching.js';

/** A number that changes with each new logo, or null when there is none. */
export const LOGO = 'extract(epoch from c.logo_at)::int';

/** Shared select, so an internship has the same shape everywhere it appears. */
export const INTERNSHIP = `
  select i.id, i.title, i.field, i.description, i.city, i.mode, i.stipend_monthly, i.duration_weeks, i.openings, i.min_cgpa,
         i.starts_on, i.apply_by, i.status, i.created_at, i.company_id, i.posted_by,
         c.name as company, ${LOGO} as logo, c.industry, c.city as company_city, c.website, c.about as company_about, c.status as company_status,
         coalesce((select json_agg(k.name order by k.name) from internship_skills x join skills k on k.id = x.skill_id
                    where x.internship_id = i.id and x.required), '[]') as required,
         coalesce((select json_agg(k.name order by k.name) from internship_skills x join skills k on k.id = x.skill_id
                    where x.internship_id = i.id and not x.required), '[]') as optional
    from internships i join companies c on c.id = i.company_id`;

/** What the public may see: open, not past the deadline, from a verified company. */
export const LISTED = "i.status = 'open' and i.apply_by >= current_date and c.status = 'verified'";

export async function openIdf() {
  const rows = await many(`select i.title || ' ' || i.description as text
    from internships i join companies c on c.id = i.company_id where ${LISTED}`);
  return buildIdf(rows.map((r) => r.text));
}

export async function setSkills(db, table, owner, id, names, required) {
  if (!names.length) return;
  const extra = table === 'internship_skills';
  await db.query(
    `insert into ${table} (${owner}, skill_id${extra ? ', required' : ''})
     select $1, id${extra ? ', $3' : ''} from skills where name = any($2) on conflict do nothing`,
    extra ? [id, names, required] : [id, names],
  );
}
