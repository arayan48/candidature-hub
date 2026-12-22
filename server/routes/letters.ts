import { Router } from 'express';
import { z } from 'zod';
import type { AuthenticatedRequest } from '../auth.js';
import { type CoverLetterRow, db, newId, nowIso } from '../db.js';

export const lettersRouter = Router();

const categoryEnum = z.enum(['alternance', 'stage', 'job_etudiant', 'cdi_cdd', 'general']);

const createLetterSchema = z.object({
  name: z.string().trim().min(1, 'Nom requis').max(140),
  category: categoryEnum.default('general'),
  content_text: z.string().min(10, 'Contenu trop court').max(60000),
  notes: z.string().max(5000).optional().default(''),
});

lettersRouter.get('/', (req: AuthenticatedRequest, res) => {
  const rows = db
    .prepare('SELECT * FROM cover_letters WHERE user_id = ? ORDER BY updated_at DESC')
    .all(req.user!.id);
  res.json({ items: rows });
});

lettersRouter.post('/', (req: AuthenticatedRequest, res) => {
  const parsed = createLetterSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Données invalides' });
    return;
  }
  const d = parsed.data;
  const id = newId();
  const now = nowIso();
  db.prepare(
    `INSERT INTO cover_letters (id, user_id, name, category, content_text, notes, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(id, req.user!.id, d.name, d.category, d.content_text, d.notes, now, now);

  const created = db.prepare('SELECT * FROM cover_letters WHERE id = ?').get(id);
  res.status(201).json(created);
});

lettersRouter.patch('/:id', (req: AuthenticatedRequest, res) => {
  const existing = db
    .prepare('SELECT * FROM cover_letters WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user!.id) as CoverLetterRow | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Lettre introuvable.' });
    return;
  }
  const parsed = createLetterSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Données invalides' });
    return;
  }
  const p = parsed.data;
  db.prepare(
    `UPDATE cover_letters SET name = ?, category = ?, content_text = ?, notes = ?, updated_at = ?
     WHERE id = ? AND user_id = ?`
  ).run(
    p.name ?? existing.name,
    p.category ?? existing.category,
    p.content_text ?? existing.content_text,
    p.notes ?? existing.notes,
    nowIso(),
    existing.id,
    req.user!.id
  );
  const updated = db.prepare('SELECT * FROM cover_letters WHERE id = ?').get(existing.id);
  res.json(updated);
});

lettersRouter.delete('/:id', (req: AuthenticatedRequest, res) => {
  const result = db
    .prepare('DELETE FROM cover_letters WHERE id = ? AND user_id = ?')
    .run(req.params.id, req.user!.id);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Lettre introuvable.' });
    return;
  }
  res.json({ ok: true });
});
