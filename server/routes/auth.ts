import { Router } from 'express';
import {
  clearSessionCookie,
  createSessionToken,
  hashPassword,
  isAuthConfigured,
  isWebAuthenticated,
  setSessionCookie,
  verifyPassword,
} from '../auth.js';
import { getSetting, setSetting } from '../db.js';

export const authRouter = Router();

authRouter.get('/status', (req, res) => {
  const configured = isAuthConfigured();
  const authenticated = configured && isWebAuthenticated(req);
  const publicUrl =
    process.env.PUBLIC_URL ||
    `${req.headers['x-forwarded-proto'] || req.protocol}://${req.headers.host}`;
  res.json({ configured, authenticated, publicUrl });
});

authRouter.post('/setup', (req, res) => {
  if (isAuthConfigured()) {
    res.status(409).json({ error: 'Un mot de passe est déjà configuré.' });
    return;
  }
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (password.length < 6) {
    res.status(400).json({ error: 'Le mot de passe doit contenir au moins 6 caractères.' });
    return;
  }
  const { hash, salt } = hashPassword(password);
  setSetting('password_hash', hash);
  setSetting('password_salt', salt);
  setSessionCookie(req, res, createSessionToken());
  res.status(201).json({ ok: true });
});

authRouter.post('/login', (req, res) => {
  if (!isAuthConfigured()) {
    res.status(400).json({ error: 'Configuration initiale requise.' });
    return;
  }
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const storedHash = getSetting('password_hash')!;
  const storedSalt = getSetting('password_salt')!;
  if (!verifyPassword(password, storedHash, storedSalt)) {
    res.status(401).json({ error: 'Mot de passe incorrect.' });
    return;
  }
  setSessionCookie(req, res, createSessionToken());
  res.json({ ok: true });
});

authRouter.post('/logout', (_req, res) => {
  clearSessionCookie(res);
  res.json({ ok: true });
});
