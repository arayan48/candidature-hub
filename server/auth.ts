import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { db, getSetting, type McpScope, type McpTokenRow, nowIso, setSetting } from './db.js';

const SESSION_COOKIE = 'ch_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 14; // 14 jours

function getSessionSecret(): string {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16) {
    return process.env.SESSION_SECRET;
  }
  const existing = getSetting('session_secret');
  if (existing) return existing;
  const generated = crypto.randomBytes(32).toString('hex');
  setSetting('session_secret', generated);
  return generated;
}

export function hashPassword(password: string, salt?: string): { hash: string; salt: string } {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { hash: derived, salt: actualSalt };
}

export function verifyPassword(password: string, storedHash: string, storedSalt: string): boolean {
  const { hash } = hashPassword(password, storedSalt);
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(storedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function isAuthConfigured(): boolean {
  return Boolean(getSetting('password_hash') && getSetting('password_salt'));
}

export function bootstrapAdminPasswordFromEnv(): void {
  if (!isAuthConfigured() && process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.length >= 6) {
    const { hash, salt } = hashPassword(process.env.ADMIN_PASSWORD);
    setSetting('password_hash', hash);
    setSetting('password_salt', salt);
  }
}

export function createSessionToken(): string {
  const payload = Buffer.from(
    JSON.stringify({ exp: Date.now() + SESSION_TTL_MS, nonce: crypto.randomBytes(8).toString('hex') })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string | undefined): boolean {
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('base64url');

  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      exp?: number;
    };
    return typeof decoded.exp === 'number' && decoded.exp > Date.now();
  } catch {
    return false;
  }
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    result[key] = decodeURIComponent(val);
  }
  return result;
}

export function setSessionCookie(req: Request, res: Response, token: string): void {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttps,
    maxAge: SESSION_TTL_MS,
    path: '/',
  });
}

export function clearSessionCookie(res: Response): void {
  res.clearCookie(SESSION_COOKIE, { path: '/' });
}

export function isWebAuthenticated(req: Request): boolean {
  const cookies = parseCookies(req.headers.cookie);
  return verifySessionToken(cookies[SESSION_COOKIE]);
}

export function requireWebAuth(req: Request, res: Response, next: NextFunction): void {
  if (!isAuthConfigured()) {
    res.status(401).json({ error: 'Configuration initiale requise', needsSetup: true });
    return;
  }
  if (!isWebAuthenticated(req)) {
    res.status(401).json({ error: 'Authentification requise' });
    return;
  }
  next();
}

export function hashApiToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function generateApiToken(): { rawToken: string; prefix: string; hash: string } {
  const secretPart = crypto.randomBytes(24).toString('hex');
  const rawToken = `ch_live_${secretPart}`;
  const prefix = rawToken.slice(0, 14);
  const hash = hashApiToken(rawToken);
  return { rawToken, prefix, hash };
}

export interface AuthenticatedMcpToken {
  id: string;
  name: string;
  scopes: McpScope[];
}

export function verifyMcpBearerToken(authHeader: string | undefined): AuthenticatedMcpToken | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const rawToken = authHeader.slice(7).trim();
  if (!rawToken) return null;

  const hash = hashApiToken(rawToken);
  const row = db
    .prepare('SELECT * FROM mcp_tokens WHERE token_hash = ?')
    .get(hash) as McpTokenRow | undefined;

  if (!row) return null;
  if (row.revoked_at) return null;
  if (row.expires_at && new Date(row.expires_at).getTime() <= Date.now()) return null;

  db.prepare('UPDATE mcp_tokens SET last_used_at = ? WHERE id = ?').run(nowIso(), row.id);

  let scopes: McpScope[] = [];
  try {
    const parsed = JSON.parse(row.scopes);
    if (Array.isArray(parsed)) scopes = parsed;
  } catch {
    scopes = [];
  }

  return {
    id: row.id,
    name: row.name,
    scopes,
  };
}
