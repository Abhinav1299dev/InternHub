import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import { isProduction } from './config/env.js';
import { loadUser, requireAppHeader } from './middleware/auth.js';
import { errorHandler } from './middleware/errors.js';
import { admin } from './routes/admin.js';
import { applications } from './routes/applications.js';
import { auth } from './routes/auth.js';
import { companies } from './routes/companies.js';
import { demo } from './routes/demo.js';
import { interviews } from './routes/interviews.js';
import { internships } from './routes/internships.js';
import { misc } from './routes/misc.js';
import { users } from './routes/users.js';
import { notFound } from './utils/errors.js';

export function createApp() {
  const app = express();
  if (isProduction) app.set('trust proxy', 1);
  app.use(helmet({ contentSecurityPolicy: { directives: { 'img-src': ["'self'", 'data:'], 'font-src': ["'self'"], 'style-src': ["'self'", "'unsafe-inline'"] } } }));
  app.use(compression());

  const api = express.Router();
  api.use(express.json({ limit: '100kb' }), cookieParser(), requireAppHeader, loadUser);
  api.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  api.use('/auth', auth);
  api.use('/users', users);
  api.use('/internships', internships);
  api.use('/companies', companies);
  api.use('/applications', applications);
  api.use('/interviews', interviews);
  api.use('/admin', admin);
  api.use('/demo', demo);
  api.use(misc);
  api.use(() => { throw notFound(); });
  app.use('/api', api);

  // In production one process serves both the API and the built website.
  const dist = fileURLToPath(new URL('../../client/dist/', import.meta.url));
  if (isProduction && existsSync(dist)) {
    app.use(express.static(dist, { index: false, setHeaders: (res, path) => {
      if (/[\\/]assets[\\/]/.test(path)) res.set('Cache-Control', 'public, max-age=31536000, immutable');
    } }));
    app.get('/{*path}', (_req, res) => res.sendFile('index.html', { root: dist }));
  }
  app.use(errorHandler);
  return app;
}
