import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { User, Member, AuthSession } from './models/index.js';

const DEV_SECRET = 'dev-only-secret-change-me-before-deployment';

export function jwtSecret() {
  const secret = (process.env.JWT_SECRET || '').trim();
  if (secret && secret.length >= 16) return secret;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET must be set to a random string of at least 16 characters in production.');
  }
  return secret || DEV_SECRET;
}

/** Fail fast at startup when production authentication is misconfigured. */
export function assertAuthConfig() {
  jwtSecret();
  if (process.env.NODE_ENV === 'production' && jwtSecret() === DEV_SECRET) {
    throw new Error('Refusing to run production with the development JWT secret.');
  }
}

export function signToken(user) {
  return jwt.sign({ id: user._id, role: user.role, kind: 'staff' }, jwtSecret(), {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d'
  });
}

export function signMemberToken(member, sessionId) {
  return jwt.sign(
    { id: member._id, kind: 'member', ...(sessionId ? { jti: sessionId } : {}) },
    jwtSecret(),
    { expiresIn: process.env.MEMBER_JWT_EXPIRES_IN || '30d' }
  );
}

/** Create a revocable member session and return its token. */
export async function createMemberSession(member, req, method = 'password') {
  const jti = crypto.randomBytes(18).toString('hex');
  const days = Number(process.env.MEMBER_SESSION_DAYS) || 30;
  await AuthSession.create({
    jti,
    member: member._id,
    method,
    userAgent: String(req.headers['user-agent'] || '').slice(0, 250),
    ip: String(req.ip || '').slice(0, 60),
    expiresAt: new Date(Date.now() + days * 24 * 60 * 60 * 1000)
  });
  return signMemberToken(member, jti);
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
    const decoded = jwt.verify(token, jwtSecret());
    const user = await User.findById(decoded.id).select('-password');
    if (!user || !user.active) return res.status(401).json({ message: 'Account is unavailable' });
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ message: 'Invalid or expired session' });
  }
}

/** Member (public website) authentication. Staff tokens are rejected here. */
export async function protectMember(req, res, next) {
  try {
    const token = readToken(req);
    if (!token) return res.status(401).json({ message: 'Please sign in to continue' });
    const decoded = jwt.verify(token, jwtSecret());
    if (decoded.kind !== 'member') return res.status(401).json({ message: 'This session is not a member session' });
    if (decoded.jti) {
      const session = await AuthSession.findOne({ jti: decoded.jti }).select('revokedAt expiresAt').lean();
      if (!session || session.revokedAt || session.expiresAt < new Date()) {
        return res.status(401).json({ message: 'This session has ended. Please sign in again.' });
      }
    }
    const member = await Member.findById(decoded.id).select('+qrToken');
    if (!member || member.status !== 'active') return res.status(401).json({ message: 'Member account is unavailable' });
    req.member = member;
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
    : status >= 500 && process.env.NODE_ENV === 'production'
      ? 'Something went wrong'
      : err.message || 'Something went wrong';
  if (status >= 500) console.error('[error]', err);
  res.status(status).json({ message, errors: err.errors ? Object.fromEntries(Object.entries(err.errors).map(([k, v]) => [k, v.message])) : undefined });
}
