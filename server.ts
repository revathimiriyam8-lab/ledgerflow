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

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distPath)) {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`LedgerFlow listening on http://localhost:${port}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start LedgerFlow server:', err);
  process.exit(1);
});
