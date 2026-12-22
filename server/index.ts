import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import compression from 'compression';
import { bootstrapAdminFromEnv, requireAuth } from './auth.js';
import { createRateLimiter, securityHeaders } from './security.js';
import { authRouter } from './routes/auth.js';
import { applicationsRouter } from './routes/applications.js';
import { interviewsRouter } from './routes/interviews.js';
import { cvsRouter } from './routes/cvs.js';
import { lettersRouter } from './routes/letters.js';
import { tokensRouter } from './routes/tokens.js';
import { adminRouter } from './routes/admin.js';
import { handleMcpRequest } from './mcp.js';

bootstrapAdminFromEnv();

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(securityHeaders);
app.use(compression());
app.use(express.json({ limit: '4mb' }));

const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: 'Trop de tentatives. Réessaie dans quelques minutes.',
});

const mcpLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 120,
  message: 'Limite de requêtes MCP atteinte.',
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'candidature-hub', version: '2.0.0' });
});

app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);
app.use('/api/auth', authRouter);

app.use('/api/applications', requireAuth, applicationsRouter);
app.use('/api/interviews', requireAuth, interviewsRouter);
app.use('/api/cvs', requireAuth, cvsRouter);
app.use('/api/letters', requireAuth, lettersRouter);
app.use('/api/tokens', requireAuth, tokensRouter);
app.use('/api/admin', requireAuth, adminRouter);

app.all('/mcp', mcpLimiter, (req, res) => {
  void handleMcpRequest(req, res);
});

const distDir = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(distDir)) {
  app.use(
    '/assets',
    express.static(path.join(distDir, 'assets'), {
      immutable: true,
      maxAge: '1y',
    })
  );
  app.use(express.static(distDir, { maxAge: '1h' }));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

const port = Number(process.env.PORT) || 3000;
app.listen(port, '0.0.0.0', () => {
  console.log(`Candidature Hub v2 prêt sur http://0.0.0.0:${port}`);
});
