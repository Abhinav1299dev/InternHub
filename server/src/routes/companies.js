import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { env } from '../config/env.js';
import { many, one, query } from '../config/db.js';
import { requireRole } from '../middleware/auth.js';
import { INTERNSHIP, LISTED, LOGO } from '../services/internships.js';
import { badRequest, notFound } from '../utils/errors.js';
import { validate } from '../utils/validate.js';

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 300 * 1024, files: 1 } });
const id = z.coerce.number().int().positive().max(2147483647);

/** The image type, read from the first bytes. SVG is left out because it can carry scripts. */
export function imageType(bytes) {
  const text = bytes.subarray(0, 12).toString('latin1');
  if (text.startsWith('\x89PNG\r\n\x1a\n')) return 'image/png';
  if (text.startsWith('\xff\xd8\xff')) return 'image/jpeg';
  if (text.startsWith('RIFF') && text.endsWith('WEBP')) return 'image/webp';
  return null;
}

const COMPANY = `select c.id, c.name, c.industry, c.city, c.website, c.about, c.founded, c.team_size, ${LOGO} as logo,
  (select count(*) from internships i where i.company_id = c.id and ${LISTED}) as open_count from companies c`;

export const companies = Router();

companies.get('/', async (_req, res) => {
  res.json({ companies: await many(`${COMPANY} where c.status = 'verified' order by open_count desc, c.name`) });
});

companies.post('/logo', requireRole('recruiter'), upload.single('logo'), async (req, res) => {
  if (env.DEMO_MODE) throw badRequest('Logo uploads are off on this demo site.');
  const type = req.file && imageType(req.file.buffer);
  if (!type) throw badRequest('Upload the logo as a PNG, JPEG or WebP image.');
  await query('update companies set logo = $2, logo_type = $3, logo_at = now() where id = $1', [req.user.company_id, req.file.buffer, type]);
  res.status(201).json(await one(`select ${LOGO} as logo from companies c where id = $1`, [req.user.company_id]));
});

companies.get('/:id', async (req, res) => {
  const company = await one(`${COMPANY} where c.id = $1 and c.status = 'verified'`, [validate(id, req.params.id)]);
  if (!company) throw notFound('Company');
  res.json({ company, internships: await many(`${INTERNSHIP} where i.company_id = $1 and ${LISTED} order by i.apply_by`, [company.id]) });
});

/** The address changes with every upload (?v=), so browsers may keep the image. */
companies.get('/:id/logo', async (req, res) => {
  const file = await one('select logo, logo_type from companies where id = $1 and logo is not null', [validate(id, req.params.id)]);
  if (!file) throw notFound('Logo');
  res.set({ 'Content-Type': file.logo_type, 'Cache-Control': 'public, max-age=31536000, immutable' }).send(file.logo);
});
