import { pool } from '../src/config/db.js';
import { migrate } from '../src/config/migrate.js';

const applied = await migrate();
console.log(applied.length ? `Applied ${applied.join(', ')}` : 'Database is up to date.');
await pool.end();
