/** Runs in the host's build step: brings the tables up to date and fills a new demo site once. */
if (!process.env.DATABASE_URL) {
  console.log('No DATABASE_URL yet, so the database was skipped. Connect one and deploy again.');
} else {
  const { one, pool } = await import('../src/config/db.js');
  const { env } = await import('../src/config/env.js');
  const { migrate } = await import('../src/config/migrate.js');
  const applied = await migrate();
  console.log(applied.length ? `Applied ${applied.join(', ')}` : 'Database is up to date.');
  if (env.DEMO_MODE && !(await one('select 1 from users limit 1'))) {
    const { loadDemo } = await import('../src/demo/load.js');
    console.log(await loadDemo());
  }
  await pool.end();
}
