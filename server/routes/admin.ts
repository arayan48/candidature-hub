import fs from 'node:fs';
import { type NextFunction, type Response, Router } from 'express';
import { z } from 'zod';
import { type AuthenticatedRequest, isSignupAllowed } from '../auth.js';
import { db, DB_PATH, nowIso } from '../db.js';

export const adminRouter = Router();

function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (!req.user || req.user.role !== 'admin') {
    res.status(403).json({ error: 'Accès réservé aux administrateurs.' });
    return;
  }
  next();
}

adminRouter.use(requireAdmin);

adminRouter.get('/overview', (_req, res) => {
  const users = db
    .prepare(
      `SELECT u.id, u.name, u.email, u.role, u.totp_enabled, u.created_at,
        (SELECT COUNT(*) FROM applications a WHERE a.user_id = u.id) AS applications_count,
        (SELECT COUNT(*) FROM cvs c WHERE c.user_id = u.id) AS cvs_count,
        (SELECT COUNT(*) FROM sessions s WHERE s.user_id = u.id) AS sessions_count
       FROM users u
       ORDER BY u.created_at ASC`
    )
    .all();

  const totals = {
    users: (db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }).c,
    applications: (db.prepare('SELECT COUNT(*) as c FROM applications').get() as { c: number }).c,
    cvs: (db.prepare('SELECT COUNT(*) as c FROM cvs').get() as { c: number }).c,
    activeTokens: (
      db.prepare('SELECT COUNT(*) as c FROM mcp_tokens WHERE revoked_at IS NULL').get() as {
        c: number;
      }
    ).c,
    dbSizeBytes: fs.existsSync(DB_PATH) ? fs.statSync(DB_PATH).size : 0,
  };

  res.json({
    allowSignup: isSignupAllowed(),
    totals,
    users,
  });
});

adminRouter.patch('/settings', (req, res) => {
  const parsed = z.object({ allow_signup: z.boolean() }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Paramètres invalides.' });
    return;
  }
  db.prepare(
    "INSERT INTO settings (key, value) VALUES ('allow_signup', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
  ).run(parsed.data.allow_signup ? 'true' : 'false');
  res.json({ ok: true, allowSignup: parsed.data.allow_signup });
});

adminRouter.patch('/users/:id/role', (req: AuthenticatedRequest, res) => {
  const parsed = z.object({ role: z.enum(['admin', 'user']) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Rôle invalide.' });
    return;
  }
  if (req.params.id === req.user!.id && parsed.data.role !== 'admin') {
    res.status(400).json({ error: 'Impossible de retirer tes propres droits administrateur.' });
    return;
  }
  const result = db
    .prepare('UPDATE users SET role = ?, updated_at = ? WHERE id = ?')
    .run(parsed.data.role, nowIso(), req.params.id);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Utilisateur introuvable.' });
    return;
  }
  res.json({ ok: true });
});

adminRouter.delete('/users/:id', (req: AuthenticatedRequest, res) => {
  if (req.params.id === req.user!.id) {
    res.status(400).json({ error: 'Impossible de supprimer ton propre compte administrateur.' });
    return;
  }
  const result = db.prepare('DELETE FROM users WHERE id = ?').run(req.params.id);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Utilisateur introuvable.' });
    return;
  }
  res.json({ ok: true });
});
