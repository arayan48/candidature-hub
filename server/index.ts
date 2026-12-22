import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { bootstrapAdminPasswordFromEnv, requireWebAuth } from './auth.js';
import { authRouter } from './routes/auth.js';
import { applicationsRouter } from './routes/applications.js';
import { cvsRouter } from './routes/cvs.js';
import { tokensRouter } from './routes/tokens.js';
import { handleMcpRequest } from './mcp.js';

bootstrapAdminPasswordFromEnv();

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '4mb' }));

// Health check (Docker / Coolify)
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'candidature-hub' });
});

// Authentification web
app.use('/api/auth', authRouter);

// API protégée par session web
app.use('/api/applications', requireWebAuth, applicationsRouter);
app.use('/api/cvs', requireWebAuth, cvsRouter);
app.use('/api/tokens', requireWebAuth, tokensRouter);

// Endpoint MCP distant sécurisé par Bearer Token approuvé par l'utilisateur
app.all('/mcp', (req, res) => {
  void handleMcpRequest(req, res);
});

// Service des fichiers statiques en production
const distDir = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

const port = Number(process.env.PORT) || 3000;
app.listen(port, '0.0.0.0', () => {
  console.log(`Candidature Hub prêt sur http://0.0.0.0:${port} (MCP sur /mcp)`);
});
