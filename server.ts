import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import authRoutes from './server/routes/auth.ts';
import workspaceRoutes from './server/routes/workspace.ts';
import { ensureDemoSeeded } from './server/services/seed.ts';

async function bootstrap() {
  ensureDemoSeeded();

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'LedgerFlow' });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api', workspaceRoutes);

  const isProd = process.env.NODE_ENV === 'production';
  const distPath = path.resolve(process.cwd(), 'dist');
