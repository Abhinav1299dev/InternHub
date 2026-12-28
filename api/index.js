/** Entry point on Vercel, where the API runs as a function and the website is served as static files. */
import { attachDatabasePool } from '@vercel/functions';
import { createApp } from '../server/src/app.js';
import { pool } from '../server/src/config/db.js';

attachDatabasePool(pool); // closes idle connections before the function is paused
export default createApp();
