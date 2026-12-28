import { Router } from 'express';
import { env } from '../config/env.js';
import { loadDemo } from '../demo/load.js';
import { notFound } from '../utils/errors.js';

export const demo = Router();

/** Called once a night by the host's scheduler, which sends CRON_SECRET. Looks like any missing page to everyone else. */
demo.get('/reset', async (req, res) => {
  if (!env.DEMO_MODE || !env.CRON_SECRET || req.get('authorization') !== `Bearer ${env.CRON_SECRET}`) throw notFound();
  res.json({ message: await loadDemo() });
});
