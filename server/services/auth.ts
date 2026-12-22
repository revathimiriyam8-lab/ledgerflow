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
