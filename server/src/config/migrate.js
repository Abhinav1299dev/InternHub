import { readFile, readdir } from 'node:fs/promises';
import { transaction } from './db.js';
import { SKILL_NAMES } from '../services/skills.js';

const folder = new URL('../../../database/migrations/', import.meta.url);

/** Apply every migration that has not run yet, in filename order, under a lock. */
export async function migrate() {
  const files = (await readdir(folder)).filter((f) => f.endsWith('.sql')).sort();
  return transaction(async (db) => {
    await db.query('select pg_advisory_xact_lock(724001)');
    await db.query(`create table if not exists schema_migrations (
      name text primary key, applied_at timestamptz not null default now())`);
    const done = new Set((await db.query('select name from schema_migrations')).rows.map((r) => r.name));
    const applied = [];
    for (const file of files.filter((f) => !done.has(f))) {
      await db.query(await readFile(new URL(file, folder), 'utf8'));
      await db.query('insert into schema_migrations (name) values ($1)', [file]);
      applied.push(file);
    }
    // The skill list lives in code, next to the résumé matcher; the table mirrors it.
    await db.query('insert into skills (name) select unnest($1::text[]) on conflict do nothing', [SKILL_NAMES]);
    return applied;
  });
}
