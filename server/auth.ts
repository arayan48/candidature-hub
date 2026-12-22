import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import {
  db,
  type McpScope,
  type McpTokenRow,
  newId,
  nowIso,
  type SessionRow,
  type UserRow,
} from './db.js';

export const SESSION_COOKIE = 'ch_session';
export const OAUTH_STATE_COOKIE = 'ch_oauth_state';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 jours

export interface AuthenticatedRequest extends Request {
  user?: UserRow;
  sessionId?: string;
}

export function hashSecret(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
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

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      result[key] = decodeURIComponent(val);
    } catch {
      result[key] = val;
    }
  }
  return result;
}

export function isHttpsRequest(req: Request): boolean {
  return req.secure || req.headers['x-forwarded-proto'] === 'https';
}

export function createSession(req: Request, res: Response, userId: string): string {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashSecret(rawToken);
  const id = newId();
  const now = nowIso();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
  const ua = String(req.headers['user-agent'] || '').slice(0, 240);
  const ip = String(req.ip || req.socket.remoteAddress || '').slice(0, 80);

  db.prepare(
    `INSERT INTO sessions (id, user_id, token_hash, user_agent, ip_address, created_at, expires_at, last_seen_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(id, userId, tokenHash, ua, ip, now, expiresAt, now);

  res.cookie(SESSION_COOKIE, rawToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttpsRequest(req),
    maxAge: SESSION_TTL_MS,
    path: '/',
  });

  return id;
}

export function destroyCurrentSession(req: Request, res: Response): void {
  const cookies = parseCookies(req.headers.cookie);
  const rawToken = cookies[SESSION_COOKIE];
  if (rawToken) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashSecret(rawToken));
  }
  res.clearCookie(SESSION_COOKIE, { path: '/' });
}

export function getSessionFromRequest(req: Request): { user: UserRow; session: SessionRow } | null {
  const cookies = parseCookies(req.headers.cookie);
  const rawToken = cookies[SESSION_COOKIE];
  if (!rawToken) return null;

  const tokenHash = hashSecret(rawToken);
  const session = db
    .prepare('SELECT * FROM sessions WHERE token_hash = ?')
    .get(tokenHash) as SessionRow | undefined;

  if (!session) return null;
  if (new Date(session.expires_at).getTime() <= Date.now()) {
    db.prepare('DELETE FROM sessions WHERE id = ?').run(session.id);
    return null;
  }

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(session.user_id) as
    | UserRow
    | undefined;
  if (!user) return null;

  db.prepare('UPDATE sessions SET last_seen_at = ? WHERE id = ?').run(nowIso(), session.id);
  return { user, session };
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const found = getSessionFromRequest(req);
  if (!found) {
    res.status(401).json({ error: 'Authentification requise.' });
    return;
  }
  req.user = found.user;
  req.sessionId = found.session.id;
  next();
}

export function sanitizeUser(user: UserRow) {
  const oauthRows = db
    .prepare('SELECT provider, provider_email, created_at FROM oauth_accounts WHERE user_id = ?')
    .all(user.id) as { provider: string; provider_email: string | null; created_at: string }[];

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    avatar_url: user.avatar_url,
    role: user.role,
    has_password: Boolean(user.password_hash),
    weekly_goal: user.weekly_goal,
    followup_days: user.followup_days,
    totp_enabled: Boolean(user.totp_enabled),
    oauth_providers: oauthRows,
    created_at: user.created_at,
  };
}

export function isSignupAllowed(): boolean {
  const count = (db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }).c;
  if (count === 0) return true;
  const dbSetting = db
    .prepare("SELECT value FROM settings WHERE key = 'allow_signup'")
    .get() as { value: string } | undefined;
  if (dbSetting) return dbSetting.value === 'true';
  const env = process.env.ALLOW_SIGNUP;
  if (env === 'false' || env === '0') return false;
  return true;
}

export function getOAuthConfig() {
  return {
    google: {
      enabled: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
      clientId: process.env.GOOGLE_CLIENT_ID || '',
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
    },
    github: {
      enabled: Boolean(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET),
      clientId: process.env.GITHUB_CLIENT_ID || '',
      clientSecret: process.env.GITHUB_CLIENT_SECRET || '',
    },
  };
}

export function getPublicUrl(req: Request): string {
  if (process.env.PUBLIC_URL) return process.env.PUBLIC_URL.replace(/\/$/, '');
  const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol;
  return `${proto}://${req.headers.host}`;
}

export function bootstrapAdminFromEnv(): void {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password || password.length < 6) return;

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) return;

  const { hash, salt } = hashPassword(password);
  const now = nowIso();
  db.prepare(
    `INSERT INTO users (id, email, name, password_hash, password_salt, role, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 'admin', ?, ?)`
  ).run(newId(), email, process.env.ADMIN_NAME || 'Admin', hash, salt, now, now);
}

export function generateApiToken(): { rawToken: string; prefix: string; hash: string } {
  const secretPart = crypto.randomBytes(24).toString('hex');
  const rawToken = `ch_live_${secretPart}`;
  return {
    rawToken,
    prefix: rawToken.slice(0, 14),
    hash: hashSecret(rawToken),
  };
}

export interface AuthenticatedMcpToken {
  id: string;
  userId: string;
  name: string;
  scopes: McpScope[];
}

export function verifyMcpBearerToken(authHeader: string | undefined): AuthenticatedMcpToken | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const rawToken = authHeader.slice(7).trim();
  if (!rawToken) return null;

  const hash = hashSecret(rawToken);
  const row = db
    .prepare('SELECT * FROM mcp_tokens WHERE token_hash = ?')
    .get(hash) as McpTokenRow | undefined;

  if (!row || row.revoked_at) return null;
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
    userId: row.user_id,
    name: row.name,
    scopes,
  };
}
