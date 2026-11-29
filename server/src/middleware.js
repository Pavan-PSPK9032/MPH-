import jwt from 'jsonwebtoken';
import { User } from './models/index.js';

const SECRET = process.env.JWT_SECRET || 'dev-only-secret-change-me-before-deployment';

export function signToken(user) {
  return jwt.sign({ id: user._id, role: user.role }, SECRET, { expiresIn: '7d' });
}

function readToken(req) {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) return header.slice(7);
  const cookie = req.headers.cookie?.split(';').map((c) => c.trim()).find((c) => c.startsWith('token='));
  if (cookie) return decodeURIComponent(cookie.slice(6));
  return null;
}

export async function protect(req, res, next) {
  try {
    const token = readToken(req);
    if (!token) return res.status(401).json({ message: 'Authentication required' });
    const decoded = jwt.verify(token, SECRET);
    const user = await User.findById(decoded.id).select('-password');
    if (!user || !user.active) return res.status(401).json({ message: 'Account is unavailable' });
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ message: 'Invalid or expired session' });
  }
}

export function role(...allowed) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ message: 'Authentication required' });
    if (!allowed.includes(req.user.role)) return res.status(403).json({ message: 'You do not have permission for this action' });
    next();
  };
}

export function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  const status = err.status || (err.code === 11000 ? 409 : err.name === 'ValidationError' || err.name === 'CastError' ? 400 : 500);
  const message = err.code === 11000
    ? 'A record with that unique value already exists'
    : err.message || 'Something went wrong';
  if (status >= 500) console.error('[error]', err);
  res.status(status).json({ message, errors: err.errors ? Object.fromEntries(Object.entries(err.errors).map(([k, v]) => [k, v.message])) : undefined });
}
