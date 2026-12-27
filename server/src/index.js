import { createApp } from './app.js';
import { pool } from './config/db.js';
import { env } from './config/env.js';
import { migrate } from './config/migrate.js';

const applied = await migrate();
if (applied.length) console.log(`Applied ${applied.join(', ')}`);

const server = createApp().listen(env.PORT, () => console.log(`InternHub API on http://localhost:${env.PORT}`));

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.close(async () => { await pool.end(); process.exit(0); }));
}
