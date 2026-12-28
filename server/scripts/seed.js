/** Fills an empty database with made-up data. Pass --reset to wipe it first. */
import { one, pool } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { migrate } from '../src/config/migrate.js';
import { loadDemo } from '../src/demo/load.js';

await migrate();
if ((await one('select 1 from users limit 1')) && !process.argv.includes('--reset')) {
  console.log('The database already has data, so nothing was changed. Run "npm run db:seed -- --reset" to replace it.');
} else if (env.NODE_ENV === 'production' && !env.DEMO_MODE) {
  throw new Error('Refusing to load demo data into production. Set DEMO_MODE=true if this really is a demo site.');
} else {
  console.log(await loadDemo());
}
await pool.end();
