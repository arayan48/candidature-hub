import { Router } from 'express';
import { z } from 'zod';
import { db, newId, nowIso, type SavedCvRow } from '../db.js';

export const cvsRouter = Router();

const cvCategoryEnum = z.enum(['alternance', 'stage', 'job_etudiant', 'general']);

const createCvSchema = z.object({
  name: z.string().min(1, 'Nom du CV requis').max(140),
  category: cvCategoryEnum.default('general'),
  file_name: z.string().max(240).nullable().optional().default(null),
  content_text: z.string().min(10, 'Le texte du CV est trop court').max(120000),
  notes: z.string().max(5000).optional().default(''),
});

const updateCvSchema = createCvSchema.partial();

cvsRouter.get('/', (req, res) => {
  const category = typeof req.query.category === 'string' ? req.query.category : '';
  const where = category && ['alternance', 'stage', 'job_etudiant', 'general'].includes(category)
    ? 'WHERE c.category = ?'
    : '';
  const sql = `
    SELECT c.*,
      (SELECT COUNT(*) FROM applications a WHERE a.cv_id = c.id) AS usage_count
    FROM cvs c
    ${where}
    ORDER BY c.updated_at DESC
  `;
  const rows = where ? db.prepare(sql).all(category) : db.prepare(sql).all();
  res.json({ items: rows });
});

cvsRouter.get('/:id', (req, res) => {
  const row = db
    .prepare(
      `SELECT c.*, (SELECT COUNT(*) FROM applications a WHERE a.cv_id = c.id) AS usage_count
       FROM cvs c WHERE c.id = ?`
    )
    .get(req.params.id);
  if (!row) {
    res.status(404).json({ error: 'CV introuvable.' });
    return;
  }
  res.json(row);
});

cvsRouter.post('/', (req, res) => {
  const parsed = createCvSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Données invalides', details: parsed.error.flatten() });
    return;
  }
  const d = parsed.data;
  const id = newId();
  const now = nowIso();

  db.prepare(
    `INSERT INTO cvs (id, name, category, file_name, content_text, notes, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(id, d.name.trim(), d.category, d.file_name, d.content_text, d.notes, now, now);

  const created = db
    .prepare('SELECT *, 0 AS usage_count FROM cvs WHERE id = ?')
    .get(id);
  res.status(201).json(created);
});

cvsRouter.patch('/:id', (req, res) => {
  const existing = db
    .prepare('SELECT * FROM cvs WHERE id = ?')
    .get(req.params.id) as SavedCvRow | undefined;
  if (!existing) {
    res.status(404).json({ error: 'CV introuvable.' });
    return;
  }
  const parsed = updateCvSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Données invalides', details: parsed.error.flatten() });
    return;
  }
  const p = parsed.data;
  db.prepare(
    `UPDATE cvs SET name = ?, category = ?, file_name = ?, content_text = ?, notes = ?, updated_at = ?
     WHERE id = ?`
  ).run(
    p.name !== undefined ? p.name.trim() : existing.name,
    p.category ?? existing.category,
    p.file_name !== undefined ? p.file_name : existing.file_name,
    p.content_text ?? existing.content_text,
    p.notes ?? existing.notes,
    nowIso(),
    req.params.id
  );
  const updated = db
    .prepare(
      `SELECT c.*, (SELECT COUNT(*) FROM applications a WHERE a.cv_id = c.id) AS usage_count
       FROM cvs c WHERE c.id = ?`
    )
    .get(req.params.id);
  res.json(updated);
});

cvsRouter.delete('/:id', (req, res) => {
  const result = db.prepare('DELETE FROM cvs WHERE id = ?').run(req.params.id);
  if (result.changes === 0) {
    res.status(404).json({ error: 'CV introuvable.' });
    return;
  }
  res.json({ ok: true });
});
