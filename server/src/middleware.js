import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { User, Member, AuthSession } from './models/index.js';

/** No built-in fallback secret exists: production and development must both configure one. */
export function jwtSecret() {
  const secret = (process.env.JWT_SECRET || '').trim();
  if (secret.length < 16) {
    throw new Error('JWT_SECRET must be set to a random string of at least 16 characters.');
  }
  return secret;
}

/** Fail fast at startup when authentication is misconfigured. */
export function assertAuthConfig() {
  jwtSecret();
  if (process.env.NODE_ENV === 'production' && !process.env.ADMIN_PASSWORD) {
    console.warn('[auth] ADMIN_PASSWORD is not set — the Super Admin cannot be provisioned from deployment secrets.');
  }
}

export function signToken(user) {
  return jwt.sign(
    { id: user._id, role: user.role, kind: 'staff', ver: user.tokenVersion || 0 },
    jwtSecret(),
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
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

const unauthenticated = (res, message = 'Authentication required') => res.status(401).json({ message });

export async function protect(req, res, next) {
  try {
    const token = readToken(req);
    if (!token) return unauthenticated(res);
    const decoded = jwt.verify(token, jwtSecret());
    // Member tokens must never be usable on staff endpoints.
    if (decoded.kind !== 'staff') return unauthenticated(res, 'This session is not a staff session');
    const user = await User.findById(decoded.id).select('-password');
    if (!user || !user.active) return unauthenticated(res, 'Account is unavailable');
    if ((decoded.ver ?? 0) !== (user.tokenVersion || 0)) {
      return unauthenticated(res, 'This session has ended. Please sign in again.');
    }
    req.user = user;
    next();
  } catch {
    return unauthenticated(res, 'Invalid or expired session');
  }
}

/** Member (public website) authentication. Staff tokens are rejected here. */
export async function protectMember(req, res, next) {
  try {
    const token = readToken(req);
    if (!token) return unauthenticated(res, 'Please sign in to continue');
    const decoded = jwt.verify(token, jwtSecret());
    if (decoded.kind !== 'member') return unauthenticated(res, 'This session is not a member session');
    if (decoded.jti) {
      const session = await AuthSession.findOne({ jti: decoded.jti }).select('revokedAt expiresAt').lean();
      if (!session || session.revokedAt || session.expiresAt < new Date()) {
        return unauthenticated(res, 'This session has ended. Please sign in again.');
      }
    }
    const member = await Member.findById(decoded.id).select('+qrToken');
    if (!member || member.status !== 'active') return unauthenticated(res, 'Member account is unavailable');
    req.member = member;
    next();
  } catch {
    return unauthenticated(res, 'Invalid or expired session');
  }
}

/**
 * Route hierarchy: superadmin inherits admin, editor and viewer; admin inherits
 * editor and viewer; editor inherits viewer. Role checks are always enforced on
 * the server, regardless of what the client sends.
 */
const ROLE_RANK = { viewer: 0, editor: 1, admin: 2, superadmin: 3 };
export function role(...allowed) {
  const minimum = Math.min(...allowed.map((name) => ROLE_RANK[name] ?? Number.MAX_SAFE_INTEGER));
  return (req, res, next) => {
    if (!req.user) return unauthenticated(res);
    if ((ROLE_RANK[req.user.role] ?? -1) < minimum) {
      return res.status(403).json({ message: 'You do not have permission for this action' });
    }
    next();
  };
}

/*
 * Everything under /api requires a valid member or staff session unless it is
 * explicitly listed here. Auth bootstrap, password recovery, static site config
 * needed by the login page, and payment/webhook flows stay reachable.
 */
const PUBLIC_API_PATHS = [
  /^\/health(?:\/live)?$/,
  /^\/auth\/(?:login|setup|forgot|reset|logout)$/,
  // Needed to render the public login and registration page only.
  /^\/public\/auth-config$/,
  /^\/public\/health$/,
  /^\/public\/site$/,
  /^\/public\/languages$/,
  /^\/public\/splash$/,
  /^\/member\/(?:login|register|google|forgot|reset)$/
];

export async function siteSession(req, res, next) {
  if (PUBLIC_API_PATHS.some((pattern) => pattern.test(req.path))) return next();
  const token = readToken(req);
  if (!token) return unauthenticated(res, 'Please sign in to continue');
  try {
    const decoded = jwt.verify(token, jwtSecret());
    if (decoded.kind === 'member') {
      if (decoded.jti) {
        const session = await AuthSession.findOne({ jti: decoded.jti }).select('revokedAt expiresAt').lean();
        if (!session || session.revokedAt || session.expiresAt < new Date()) {
          return unauthenticated(res, 'This session has ended. Please sign in again.');
        }
      }
      const member = await Member.findById(decoded.id).select('+qrToken');
      if (!member || member.status !== 'active') return unauthenticated(res, 'Member account is unavailable');
      req.member = member;
      return next();
    }
    if (decoded.kind === 'staff') {
      const user = await User.findById(decoded.id).select('-password');
      if (!user || !user.active || (decoded.ver ?? 0) !== (user.tokenVersion || 0)) {
        return unauthenticated(res, 'This session has ended. Please sign in again.');
      }
      req.user = user;
      return next();
    }
    return unauthenticated(res, 'Invalid session type');
  } catch {
    return unauthenticated(res, 'Invalid or expired session');
  }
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
