import multer from 'multer';
import { HttpError } from '../utils/errors.js';

export function errorHandler(err, req, res, _next) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message, fields: err.fields });
  }
  if (err instanceof multer.MulterError) {
    const message = err.code === 'LIMIT_FILE_SIZE' ? `The file is too large. ${req.path.endsWith('/logo') ? 'Logos can be up to 300 KB.' : 'Résumés can be up to 2 MB.'}` : 'That upload could not be read.';
    return res.status(400).json({ error: message });
  }
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'The request was not valid JSON.' });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'The request is too large.' });
  // Postgres: a unique rule caught something the checks above it missed, for example two clicks at once.
  if (err.code === '23505') return res.status(409).json({ error: 'That already exists.' });
  console.error(`${req.method} ${req.path}`, err);
  res.status(500).json({ error: 'Something went wrong on our side. Try again in a minute.' });
}
