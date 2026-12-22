import crypto from 'node:crypto';
import { type Response, Router } from 'express';
import { z } from 'zod';
import {
  type AuthenticatedRequest,
  createSession,
  destroyCurrentSession,
  getOAuthConfig,
  getPublicUrl,
  getSessionFromRequest,
  hashPassword,
  isHttpsRequest,
  isSignupAllowed,
  OAUTH_STATE_COOKIE,
  parseCookies,
  requireAuth,
  sanitizeUser,
  verifyPassword,
} from '../auth.js';
import { db, newId, nowIso, type OAuthAccountRow, type UserRow } from '../db.js';

export const authRouter = Router();

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Nom requis (2 caractères min.)').max(80),
  email: z.string().trim().email('Adresse e-mail invalide').max(160),
  password: z.string().min(8, 'Mot de passe : 8 caractères minimum').max(128),
});

const loginSchema = z.object({
  email: z.string().trim().email('Adresse e-mail invalide'),
  password: z.string().min(1, 'Mot de passe requis'),
});

authRouter.get('/status', (req, res) => {
  const found = getSessionFromRequest(req);
  const oauth = getOAuthConfig();
  const userCount = (db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }).c;

  res.json({
    authenticated: Boolean(found),
    user: found ? sanitizeUser(found.user) : null,
    allowSignup: isSignupAllowed(),
    hasUsers: userCount > 0,
    publicUrl: getPublicUrl(req),
    oauth: {
      google: oauth.google.enabled,
      github: oauth.github.enabled,
    },
  });
});

authRouter.post('/register', (req, res) => {
  if (!isSignupAllowed()) {
    res.status(403).json({ error: 'Les nouvelles inscriptions sont désactivées sur cette instance.' });
    return;
  }
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Données invalides' });
    return;
  }

  const email = parsed.data.email.toLowerCase();
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) {
    res.status(409).json({ error: 'Un compte existe déjà avec cette adresse e-mail.' });
    return;
  }

  const userCount = (db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }).c;
  const role = userCount === 0 ? 'admin' : 'user';
  const { hash, salt } = hashPassword(parsed.data.password);
  const id = newId();
  const now = nowIso();

  db.prepare(
    `INSERT INTO users (id, email, name, password_hash, password_salt, role, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(id, email, parsed.data.name, hash, salt, role, now, now);

  createSession(req, res, id);
  const created = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as UserRow;
  res.status(201).json({ user: sanitizeUser(created) });
});

authRouter.post('/login', (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'E-mail ou mot de passe invalide.' });
    return;
  }
  const email = parsed.data.email.toLowerCase();
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as UserRow | undefined;

  if (!user || !user.password_hash || !user.password_salt) {
    res.status(401).json({
      error:
        user && !user.password_hash
          ? 'Ce compte utilise une connexion Google ou GitHub.'
          : 'Identifiants incorrects.',
    });
    return;
  }

  if (!verifyPassword(parsed.data.password, user.password_hash, user.password_salt)) {
    res.status(401).json({ error: 'Identifiants incorrects.' });
    return;
  }

  createSession(req, res, user.id);
  res.json({ user: sanitizeUser(user) });
});

authRouter.post('/logout', (req, res) => {
  destroyCurrentSession(req, res);
  res.json({ ok: true });
});

// Paramètres du compte connecté
authRouter.patch('/profile', requireAuth, (req: AuthenticatedRequest, res) => {
  const schema = z.object({
    name: z.string().trim().min(2).max(80).optional(),
    weekly_goal: z.number().int().min(1).max(100).optional(),
    followup_days: z.number().int().min(1).max(60).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Paramètres invalides.' });
    return;
  }
  const u = req.user!;
  db.prepare(
    `UPDATE users SET name = ?, weekly_goal = ?, followup_days = ?, updated_at = ? WHERE id = ?`
  ).run(
    parsed.data.name ?? u.name,
    parsed.data.weekly_goal ?? u.weekly_goal,
    parsed.data.followup_days ?? u.followup_days,
    nowIso(),
    u.id
  );
  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(u.id) as UserRow;
  res.json({ user: sanitizeUser(updated) });
});

authRouter.post('/password', requireAuth, (req: AuthenticatedRequest, res) => {
  const schema = z.object({
    current_password: z.string().optional(),
    new_password: z.string().min(8, 'Nouveau mot de passe : 8 caractères minimum').max(128),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Mot de passe invalide' });
    return;
  }
  const u = req.user!;
  if (u.password_hash && u.password_salt) {
    if (
      !parsed.data.current_password ||
      !verifyPassword(parsed.data.current_password, u.password_hash, u.password_salt)
    ) {
      res.status(401).json({ error: 'Mot de passe actuel incorrect.' });
      return;
    }
  }
  const { hash, salt } = hashPassword(parsed.data.new_password);
  db.prepare(
    `UPDATE users SET password_hash = ?, password_salt = ?, updated_at = ? WHERE id = ?`
  ).run(hash, salt, nowIso(), u.id);
  res.json({ ok: true });
});

authRouter.get('/sessions', requireAuth, (req: AuthenticatedRequest, res) => {
  const rows = db
    .prepare(
      `SELECT id, user_agent, ip_address, created_at, last_seen_at, expires_at
       FROM sessions WHERE user_id = ? ORDER BY last_seen_at DESC`
    )
    .all(req.user!.id);
  res.json({ items: rows, currentSessionId: req.sessionId });
});

authRouter.delete('/sessions/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  db.prepare('DELETE FROM sessions WHERE id = ? AND user_id = ?').run(req.params.id, req.user!.id);
  res.json({ ok: true });
});

authRouter.delete('/oauth/:provider', requireAuth, (req: AuthenticatedRequest, res) => {
  const provider = req.params.provider;
  const u = req.user!;
  const accounts = db
    .prepare('SELECT * FROM oauth_accounts WHERE user_id = ?')
    .all(u.id) as OAuthAccountRow[];
  if (!u.password_hash && accounts.length <= 1) {
    res.status(400).json({
      error: 'Définis d’abord un mot de passe avant de dissocier ta seule méthode de connexion.',
    });
    return;
  }
  db.prepare('DELETE FROM oauth_accounts WHERE user_id = ? AND provider = ?').run(u.id, provider);
  res.json({ ok: true });
});

// OAuth 2.0 : Google & GitHub (connexion, inscription ou liaison au compte connecté)
function setOAuthState(req: AuthenticatedRequest, res: Response, provider: 'google' | 'github'): string {
  const state = crypto.randomBytes(24).toString('hex');
  const existingSession = getSessionFromRequest(req);
  const payload = JSON.stringify({
    state,
    provider,
    linkUserId: existingSession ? existingSession.user.id : null,
  });
  res.cookie(OAUTH_STATE_COOKIE, payload, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttpsRequest(req),
    maxAge: 1000 * 60 * 10,
    path: '/',
  });
  return state;
}

function consumeOAuthState(
  req: AuthenticatedRequest,
  res: Response,
  provider: 'google' | 'github'
): { linkUserId: string | null } | null {
  const cookies = parseCookies(req.headers.cookie);
  res.clearCookie(OAUTH_STATE_COOKIE, { path: '/' });
  const raw = cookies[OAUTH_STATE_COOKIE];
  if (!raw || typeof req.query.state !== 'string') return null;
  try {
    const parsed = JSON.parse(raw) as { state: string; provider: string; linkUserId: string | null };
    if (parsed.provider !== provider || parsed.state !== req.query.state) return null;
    return { linkUserId: parsed.linkUserId };
  } catch {
    return null;
  }
}

function completeOAuthLogin(
  req: AuthenticatedRequest,
  res: Response,
  info: {
    provider: 'google' | 'github';
    providerAccountId: string;
    email: string;
    name: string;
    avatarUrl: string | null;
    linkUserId: string | null;
  }
) {
  const email = info.email.trim().toLowerCase();
  const now = nowIso();

  const existingLink = db
    .prepare('SELECT * FROM oauth_accounts WHERE provider = ? AND provider_account_id = ?')
    .get(info.provider, info.providerAccountId) as OAuthAccountRow | undefined;

  if (info.linkUserId) {
    if (existingLink && existingLink.user_id !== info.linkUserId) {
      res.redirect('/?auth_error=compte_deja_lie');
      return;
    }
    if (!existingLink) {
      db.prepare(
        `INSERT INTO oauth_accounts (id, user_id, provider, provider_account_id, provider_email, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(newId(), info.linkUserId, info.provider, info.providerAccountId, email, now);
    }
    res.redirect('/?tab=settings&linked=' + info.provider);
    return;
  }

  let userId: string;
  if (existingLink) {
    userId = existingLink.user_id;
  } else {
    const byEmail = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as
      | UserRow
      | undefined;
    if (byEmail) {
      userId = byEmail.id;
    } else {
      if (!isSignupAllowed()) {
        res.redirect('/?auth_error=inscriptions_fermees');
        return;
      }
      const userCount = (db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }).c;
      userId = newId();
      db.prepare(
        `INSERT INTO users (id, email, name, avatar_url, role, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).run(userId, email, info.name || email.split('@')[0], info.avatarUrl, userCount === 0 ? 'admin' : 'user', now, now);
    }
    db.prepare(
      `INSERT INTO oauth_accounts (id, user_id, provider, provider_account_id, provider_email, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(newId(), userId, info.provider, info.providerAccountId, email, now);
  }

  createSession(req, res, userId);
  res.redirect('/');
}

authRouter.get('/oauth/google', (req: AuthenticatedRequest, res) => {
  const cfg = getOAuthConfig().google;
  if (!cfg.enabled) {
    res.status(400).json({ error: 'Google OAuth non configuré sur ce serveur.' });
    return;
  }
  const state = setOAuthState(req, res, 'google');
  const redirectUri = `${getPublicUrl(req)}/api/auth/oauth/google/callback`;
  const params = new URLSearchParams({
    client_id: cfg.clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    prompt: 'select_account',
  });
  res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
});

authRouter.get('/oauth/google/callback', async (req: AuthenticatedRequest, res) => {
  const cfg = getOAuthConfig().google;
  const stateInfo = consumeOAuthState(req, res, 'google');
  const code = typeof req.query.code === 'string' ? req.query.code : '';
  if (!cfg.enabled || !stateInfo || !code) {
    res.redirect('/?auth_error=google_invalide');
    return;
  }
  try {
    const redirectUri = `${getPublicUrl(req)}/api/auth/oauth/google/callback`;
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: cfg.clientId,
        client_secret: cfg.clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    }).then((r) => r.json() as Promise<{ access_token?: string }>);

    if (!tokenRes.access_token) {
      res.redirect('/?auth_error=google_token');
      return;
    }

    const profile = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${tokenRes.access_token}` },
    }).then(
      (r) =>
        r.json() as Promise<{
          sub?: string;
          email?: string;
          name?: string;
          picture?: string;
        }>
    );

    if (!profile.sub || !profile.email) {
      res.redirect('/?auth_error=google_profil');
      return;
    }

    completeOAuthLogin(req, res, {
      provider: 'google',
      providerAccountId: profile.sub,
      email: profile.email,
      name: profile.name || profile.email.split('@')[0],
      avatarUrl: profile.picture || null,
      linkUserId: stateInfo.linkUserId,
    });
  } catch {
    res.redirect('/?auth_error=google_erreur');
  }
});

authRouter.get('/oauth/github', (req: AuthenticatedRequest, res) => {
  const cfg = getOAuthConfig().github;
  if (!cfg.enabled) {
    res.status(400).json({ error: 'GitHub OAuth non configuré sur ce serveur.' });
    return;
  }
  const state = setOAuthState(req, res, 'github');
  const redirectUri = `${getPublicUrl(req)}/api/auth/oauth/github/callback`;
  const params = new URLSearchParams({
    client_id: cfg.clientId,
    redirect_uri: redirectUri,
    scope: 'read:user user:email',
    state,
  });
  res.redirect(`https://github.com/login/oauth/authorize?${params.toString()}`);
});

authRouter.get('/oauth/github/callback', async (req: AuthenticatedRequest, res) => {
  const cfg = getOAuthConfig().github;
  const stateInfo = consumeOAuthState(req, res, 'github');
  const code = typeof req.query.code === 'string' ? req.query.code : '';
  if (!cfg.enabled || !stateInfo || !code) {
    res.redirect('/?auth_error=github_invalide');
    return;
  }
  try {
    const redirectUri = `${getPublicUrl(req)}/api/auth/oauth/github/callback`;
    const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        client_id: cfg.clientId,
        client_secret: cfg.clientSecret,
        code,
        redirect_uri: redirectUri,
      }),
    }).then((r) => r.json() as Promise<{ access_token?: string }>);

    if (!tokenRes.access_token) {
      res.redirect('/?auth_error=github_token');
      return;
    }

    const headers = {
      Authorization: `Bearer ${tokenRes.access_token}`,
      'User-Agent': 'candidature-hub',
      Accept: 'application/vnd.github+json',
    };

    const profile = await fetch('https://api.github.com/user', { headers }).then(
      (r) =>
        r.json() as Promise<{
          id?: number;
          login?: string;
          name?: string;
          email?: string | null;
          avatar_url?: string;
        }>
    );

    let email = profile.email || '';
    if (!email) {
      const emails = await fetch('https://api.github.com/user/emails', { headers }).then(
        (r) =>
          r.json() as Promise<{ email: string; primary: boolean; verified: boolean }[]>
      );
      const primary = emails.find((e) => e.primary && e.verified) || emails.find((e) => e.verified);
      email = primary?.email || '';
    }

    if (!profile.id || !email) {
      res.redirect('/?auth_error=github_email');
      return;
    }

    completeOAuthLogin(req, res, {
      provider: 'github',
      providerAccountId: String(profile.id),
      email,
      name: profile.name || profile.login || email.split('@')[0],
      avatarUrl: profile.avatar_url || null,
      linkUserId: stateInfo.linkUserId,
    });
  } catch {
    res.redirect('/?auth_error=github_erreur');
  }
});
