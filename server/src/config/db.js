import pg from 'pg';
import { env } from './env.js';

// numeric and bigint arrive as strings by default; nothing here exceeds what a JS number can hold.
pg.types.setTypeParser(pg.types.builtins.NUMERIC, Number);
pg.types.setTypeParser(pg.types.builtins.INT8, Number);
// Keep dates as YYYY-MM-DD so a deadline never moves with the server's time zone.
pg.types.setTypeParser(pg.types.builtins.DATE, (v) => v);

export const pool = new pg.Pool({
  connectionString: env.DATABASE_URL,
  ssl: env.DATABASE_SSL ? { rejectUnauthorized: true } : false,
  max: 10,
});
pool.on('error', (err) => console.error('Idle database connection failed:', err.message));

export const query = (text, params) => pool.query(text, params);
export const many = async (text, params, db = pool) => (await db.query(text, params)).rows;
export const one = async (text, params, db = pool) => (await db.query(text, params)).rows[0] ?? null;

/** Run fn inside a transaction; any thrown error rolls everything back. */
export async function transaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('begin');
    const result = await fn(client);
    await client.query('commit');
    return result;
  } catch (err) {
    await client.query('rollback').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}
