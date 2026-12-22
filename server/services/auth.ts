import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { store } from './storage.ts';
import type { SafeUser, SessionRecord, User } from '../types.ts';

export const SESSION_COOKIE_NAME = 'lf_session';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hexDigest] = parts;
  if (!salt || !hexDigest) return false;
  const expected = Buffer.from(hexDigest, 'hex');
  const actual = crypto.scryptSync(password, salt, expected.length);
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function toSafeUser(user: User): SafeUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    workspaceId: user.workspaceId,
    createdAt: user.createdAt,
  };
}

export function createSession(user: User): { token: string; record: SessionRecord } {
  const token = crypto.randomBytes(32).toString('hex');
  const now = new Date();
  const record: SessionRecord = {
    tokenHash: hashToken(token),
    userId: user.id,
    workspaceId: user.workspaceId,
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + SESSION_TTL_MS).toISOString(),
  };
  const existing = store.getSessions().filter((s) => new Date(s.expiresAt).getTime() > now.getTime());
  existing.push(record);
  store.saveSessions(existing);
  return { token, record };
}

export function destroySession(token: string): void {
  const targetHash = hashToken(token);
  const remaining = store.getSessions().filter((s) => s.tokenHash !== targetHash);
  store.saveSessions(remaining);
}

export function parseCookies(header?: string): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!header) return cookies;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const value = part.slice(idx + 1).trim();
    try {
      cookies[key] = decodeURIComponent(value);
    } catch {
      cookies[key] = value;
    }
  }
  return cookies;
}

function isHttpsRequest(req: Request): boolean {
  if (req.secure) return true;
  const proto = req.header('x-forwarded-proto');
  return Boolean(proto && proto.split(',')[0].trim() === 'https');
}

export function setSessionCookie(req: Request, res: Response, token: string): void {
  const isSecure = isHttpsRequest(req);
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
  ];
  if (isSecure) {
    attrs.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    attrs.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

export function clearSessionCookie(req: Request, res: Response): void {
  const isSecure = isHttpsRequest(req);
  const attrs = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
  ];
  if (isSecure) {
    attrs.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    attrs.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

export interface AuthedRequest extends Request {
  user?: SafeUser;
  workspaceId?: string;
  sessionToken?: string;
}

export function resolveSessionUser(req: Request): { user: SafeUser; token: string } | null {
  const authHeader = req.header('authorization');
  let token = '';
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  }
  if (!token) {
    const cookies = parseCookies(req.header('cookie'));
    token = cookies[SESSION_COOKIE_NAME] || '';
  }
  if (!token) return null;

  const tokenHash = hashToken(token);
  const sessions = store.getSessions();
  const session = sessions.find((s) => s.tokenHash === tokenHash);
  if (!session) return null;
  if (new Date(session.expiresAt).getTime() <= Date.now()) {
    store.saveSessions(sessions.filter((s) => s.tokenHash !== tokenHash));
    return null;
  }

  const user = store.getUsers().find((u) => u.id === session.userId);
  if (!user) return null;
  return { user: toSafeUser(user), token };
}

/** Verify CSRF protections on cookie-authenticated state-changing requests */
export function verifyCsrf(req: Request): boolean {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return true;

  // Custom request header cannot be forged cross-origin without CORS preflight
  if (req.header('x-requested-with') === 'LedgerFlow') return true;

  const origin = req.header('origin');
  const forwardedHost = req.header('x-forwarded-host') || req.header('host');
  if (origin && forwardedHost) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === forwardedHost) return true;
    } catch {
      return false;
    }
  }
  return false;
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const resolved = resolveSessionUser(req);
  if (!resolved) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  // If authenticated via cookie (not Bearer), verify CSRF origin/header on mutations
  const usesBearer = Boolean(req.header('authorization')?.startsWith('Bearer '));
  if (!usesBearer && !verifyCsrf(req)) {
    res.status(403).json({ error: 'Request verification failed.' });
    return;
  }

  req.user = resolved.user;
  req.workspaceId = resolved.user.workspaceId;
  req.sessionToken = resolved.token;
  next();
}
