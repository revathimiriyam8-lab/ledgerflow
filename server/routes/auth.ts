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
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  if (password.length < 8) {
    res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    return;
  }

  const users = store.getUsers();
  if (users.some((u) => u.email === email)) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const workspaceId = generateId('ws');
  const user: User = {
    id: generateId('usr'),
    name,
    email,
    passwordHash: hashPassword(password),
    role: 'owner',
    workspaceId,
    createdAt: new Date().toISOString(),
  };

  store.saveUsers([...users, user]);

  if (includeSampleData) {
    seedWorkspaceData(workspaceId, businessName);
  } else {
    const accounts = buildDefaultAccounts(workspaceId);
    const settings = buildDefaultSettings(workspaceId, businessName);
    settings.nextInvoiceSequence = 1;
    settings.nextBillSequence = 1;
    settings.email = email;
    store.saveAccounts([...store.getAccounts(), ...accounts]);
    store.saveSettings([...store.getSettings(), settings]);
  }

  const { token } = createSession(user);
  setSessionCookie(req, res, token);

  res.status(201).json({
    authenticated: true,
    user: toSafeUser(user),
    businessName,
  });
});

router.post('/login', (req, res) => {
  if (!verifyCsrf(req)) {
    res.status(403).json({ error: 'Request verification failed.' });
    return;
  }
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');

  if (!email || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  const user = store.getUsers().find((u) => u.email === email);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const { token } = createSession(user);
  setSessionCookie(req, res, token);
  const settings = store.getSettings().find((s) => s.workspaceId === user.workspaceId);

  res.json({
    authenticated: true,
    user: toSafeUser(user),
    businessName: settings?.businessName || 'My Business',
  });
});

router.post('/logout', (req, res) => {
  const resolved = resolveSessionUser(req);
  if (resolved) {
    destroySession(resolved.token);
  }
  clearSessionCookie(req, res);
  res.json({ authenticated: false });
});

export default router;
