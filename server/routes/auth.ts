import { Router } from 'express';
import {
  clearSessionCookie,
  createSession,
  destroySession,
  hashPassword,
  resolveSessionUser,
  setSessionCookie,
  toSafeUser,
  verifyCsrf,
  verifyPassword,
} from '../services/auth.ts';
import { buildDefaultAccounts, buildDefaultSettings, DEMO_EMAIL, seedWorkspaceData } from '../services/seed.ts';
import { generateId, store } from '../services/storage.ts';
import type { User } from '../types.ts';

const router = Router();

router.get('/me', (req, res) => {
  const resolved = resolveSessionUser(req);
  if (!resolved) {
    res.json({ authenticated: false, user: null, demoEmail: DEMO_EMAIL });
    return;
  }
  const settings = store.getSettings().find((s) => s.workspaceId === resolved.user.workspaceId) || null;
  res.json({
    authenticated: true,
    user: resolved.user,
    businessName: settings?.businessName || 'My Business',
    demoEmail: DEMO_EMAIL,
  });
});

router.post('/register', (req, res) => {
  if (!verifyCsrf(req)) {
    res.status(403).json({ error: 'Request verification failed.' });
    return;
  }
  const name = String(req.body?.name || '').trim();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const businessName = String(req.body?.businessName || '').trim() || `${name || 'My'} Studio`;
  const includeSampleData = Boolean(req.body?.includeSampleData);

  if (!name || name.length < 2) {
    res.status(400).json({ error: 'Please enter your full name.' });
