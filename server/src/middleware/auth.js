import jwt from 'jsonwebtoken';
import { env, isProduction } from '../config/env.js';
import { one } from '../config/db.js';
import { forbidden, unauthorized } from '../utils/errors.js';

const COOKIE = 'internhub_session';
const cookieOptions = { httpOnly: true, sameSite: 'lax', secure: isProduction, path: '/' };

export function startSession(res, user) {
  const token = jwt.sign({ sub: String(user.id), tv: user.token_version }, env.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: `${env.SESSION_HOURS}h`,
  });
  res.cookie(COOKIE, token, { ...cookieOptions, maxAge: env.SESSION_HOURS * 3600_000 });
}

export const endSession = (res) => res.clearCookie(COOKIE, cookieOptions);

/**
 * Attach req.user when the session cookie is valid. The user is re-read on every request, so
 * suspending an account or changing a password ends its sessions immediately.
 */
export async function loadUser(req, _res, next) {
  const token = req.cookies?.[COOKIE];
  if (!token) return next();
  let claims;
  try {
    claims = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch {
    return next();
  }
  const user = await one(
    `select u.id, u.email, u.full_name, u.role, u.status, u.token_version, u.created_at,
            r.company_id, coalesce(s.department_id, f.department_id) as department_id
       from users u
       left join recruiters r on r.user_id = u.id
       left join students s on s.user_id = u.id
       left join faculty f on f.user_id = u.id
      where u.id = $1`,
    [Number(claims.sub)],
  );
  // Ids start again when a demo is reset, so a session older than its account belongs to someone else.
  if (user && claims.iat * 1000 < user.created_at.getTime() - 60_000) return next();
  if (user && user.status === 'active' && user.token_version === claims.tv) req.user = user;
  next();
}

/** Allow only the given roles. With no arguments, any logged-in user passes. */
export const requireRole = (...roles) => (req, _res, next) => {
  if (!req.user) throw unauthorized();
  if (roles.length && !roles.includes(req.user.role)) throw forbidden();
  next();
};

/**
 * CSRF guard. Browsers will not send a custom header across origins without a CORS preflight,
 * and this API never approves one.
 */
export function requireAppHeader(req, _res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (req.get('x-internhub') !== '1') throw forbidden('This request did not come from InternHub.');
  next();
}
