import { Router } from 'express';
import { z } from 'zod';
import { type AuthenticatedRequest, generateApiToken } from '../auth.js';
import { ALL_MCP_SCOPES, db, type McpTokenRow, newId, nowIso } from '../db.js';

export const tokensRouter = Router();

const createTokenSchema = z.object({
  name: z.string().min(1, 'Nom du token requis').max(100),
  scopes: z
    .array(z.enum(ALL_MCP_SCOPES as [string, ...string[]]))
    .min(1, 'Choisir au moins une permission'),
  expires_in_days: z.number().int().min(1).max(3650).nullable().optional().default(null),
});

function formatTokenRow(row: McpTokenRow) {
  let scopes: string[] = [];
  try {
    scopes = JSON.parse(row.scopes);
  } catch {
    scopes = [];
  }
  return {
    id: row.id,
    name: row.name,
    token_prefix: row.token_prefix,
    scopes,
    created_at: row.created_at,
    expires_at: row.expires_at,
    last_used_at: row.last_used_at,
    revoked_at: row.revoked_at,
  };
}

tokensRouter.get('/', (req: AuthenticatedRequest, res) => {
  const rows = db
    .prepare('SELECT * FROM mcp_tokens WHERE user_id = ? ORDER BY created_at DESC')
    .all(req.user!.id) as McpTokenRow[];
  res.json({ items: rows.map(formatTokenRow) });
});

tokensRouter.post('/', (req: AuthenticatedRequest, res) => {
  const parsed = createTokenSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Données invalides' });
    return;
  }
  const { name, scopes, expires_in_days } = parsed.data;
  const { rawToken, prefix, hash } = generateApiToken();
  const id = newId();
  const createdAt = nowIso();
  const expiresAt = expires_in_days
    ? new Date(Date.now() + expires_in_days * 86400 * 1000).toISOString()
    : null;

  db.prepare(
    `INSERT INTO mcp_tokens (id, user_id, name, token_prefix, token_hash, scopes, created_at, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(id, req.user!.id, name.trim(), prefix, hash, JSON.stringify(scopes), createdAt, expiresAt);

  const created = db.prepare('SELECT * FROM mcp_tokens WHERE id = ?').get(id) as McpTokenRow;
  res.status(201).json({
    token: formatTokenRow(created),
    secret: rawToken,
  });
});

tokensRouter.post('/:id/revoke', (req: AuthenticatedRequest, res) => {
  const result = db
    .prepare(
      'UPDATE mcp_tokens SET revoked_at = ? WHERE id = ? AND user_id = ? AND revoked_at IS NULL'
    )
    .run(nowIso(), req.params.id, req.user!.id);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Token introuvable ou déjà révoqué.' });
    return;
  }
  res.json({ ok: true });
});

tokensRouter.delete('/:id', (req: AuthenticatedRequest, res) => {
  const result = db
    .prepare('DELETE FROM mcp_tokens WHERE id = ? AND user_id = ?')
    .run(req.params.id, req.user!.id);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Token introuvable.' });
    return;
  }
  res.json({ ok: true });
});

tokensRouter.get('/audit', (req: AuthenticatedRequest, res) => {
  const limit = Math.min(Number(req.query.limit) || 50, 200);
  const rows = db
    .prepare('SELECT * FROM mcp_audit_logs WHERE user_id = ? ORDER BY created_at DESC LIMIT ?')
    .all(req.user!.id, limit);
  res.json({ items: rows });
});
