import { Router } from 'express';
import { z } from 'zod';
import type { AuthenticatedRequest } from '../auth.js';
import { db, newId, nowIso, type SavedCvRow } from '../db.js';

export const cvsRouter = Router();

const cvCategoryEnum = z.enum(['alternance', 'stage', 'job_etudiant', 'cdi_cdd', 'general']);

const createCvSchema = z.object({
  name: z.string().min(1, 'Nom du CV requis').max(140),
  category: cvCategoryEnum.default('general'),
  version: z.string().max(30).optional().default('v1'),
  tags: z.string().max(240).optional().default(''),
  file_name: z.string().max(240).nullable().optional().default(null),
  content_text: z.string().min(10, 'Le texte du CV est trop court').max(120000),
  notes: z.string().max(5000).optional().default(''),
});

const updateCvSchema = createCvSchema.partial();

cvsRouter.get('/', (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  const rows = db
    .prepare(
      `SELECT c.*,
        (SELECT COUNT(*) FROM applications a WHERE a.cv_id = c.id AND a.user_id = c.user_id) AS usage_count,
        (SELECT COUNT(*) FROM applications a WHERE a.cv_id = c.id AND a.user_id = c.user_id AND a.status IN ('entretien_rh','entretien_tech','positif')) AS success_count
       FROM cvs c
       WHERE c.user_id = ?
       ORDER BY c.updated_at DESC`
    )
    .all(userId);
  res.json({ items: rows });
});

cvsRouter.post('/', (req: AuthenticatedRequest, res) => {
  const parsed = createCvSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Données invalides' });
    return;
  }
  const d = parsed.data;
  const id = newId();
  const now = nowIso();

  db.prepare(
    `INSERT INTO cvs (id, user_id, name, category, version, tags, file_name, content_text, notes, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    req.user!.id,
    d.name.trim(),
    d.category,
    d.version.trim() || 'v1',
    d.tags.trim(),
    d.file_name,
    d.content_text,
    d.notes,
    now,
    now
  );

  const created = db
    .prepare('SELECT *, 0 AS usage_count, 0 AS success_count FROM cvs WHERE id = ?')
    .get(id);
  res.status(201).json(created);
});

cvsRouter.patch('/:id', (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  const existing = db
    .prepare('SELECT * FROM cvs WHERE id = ? AND user_id = ?')
    .get(req.params.id, userId) as SavedCvRow | undefined;
  if (!existing) {
    res.status(404).json({ error: 'CV introuvable.' });
    return;
  }
  const parsed = updateCvSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Données invalides' });
    return;
  }
  const p = parsed.data;
  db.prepare(
    `UPDATE cvs SET name = ?, category = ?, version = ?, tags = ?, file_name = ?, content_text = ?, notes = ?, updated_at = ?
     WHERE id = ? AND user_id = ?`
  ).run(
    p.name !== undefined ? p.name.trim() : existing.name,
    p.category ?? existing.category,
    p.version !== undefined ? p.version.trim() : existing.version,
    p.tags !== undefined ? p.tags.trim() : existing.tags,
    p.file_name !== undefined ? p.file_name : existing.file_name,
    p.content_text ?? existing.content_text,
    p.notes ?? existing.notes,
    nowIso(),
    existing.id,
    userId
  );

  const updated = db
    .prepare(
      `SELECT c.*,
        (SELECT COUNT(*) FROM applications a WHERE a.cv_id = c.id) AS usage_count,
        (SELECT COUNT(*) FROM applications a WHERE a.cv_id = c.id AND a.status IN ('entretien_rh','entretien_tech','positif')) AS success_count
       FROM cvs c WHERE c.id = ?`
    )
    .get(existing.id);
  res.json(updated);
});

cvsRouter.delete('/:id', (req: AuthenticatedRequest, res) => {
  const result = db
    .prepare('DELETE FROM cvs WHERE id = ? AND user_id = ?')
    .run(req.params.id, req.user!.id);
  if (result.changes === 0) {
    res.status(404).json({ error: 'CV introuvable.' });
    return;
  }
  res.json({ ok: true });
});
