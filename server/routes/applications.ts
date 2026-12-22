import { Router } from 'express';
import { z } from 'zod';
import {
  type ApplicationRow,
  db,
  getDashboardStats,
  newId,
  nowIso,
} from '../db.js';

export const applicationsRouter = Router();

const categoryEnum = z.enum(['alternance', 'stage', 'job_etudiant']);
const statusEnum = z.enum([
  'a_postuler',
  'postule',
  'entretien',
  'positif',
  'negatif',
  'sans_reponse',
]);

const createSchema = z.object({
  company: z.string().min(1, 'Entreprise requise').max(140),
  role: z.string().min(1, 'Poste requis').max(180),
  category: categoryEnum.default('alternance'),
  status: statusEnum.default('postule'),
  location: z.string().max(140).optional().default(''),
  work_mode: z.string().max(60).optional().default(''),
  url: z.string().max(500).optional().default(''),
  applied_at: z.string().nullable().optional().default(null),
  response_at: z.string().nullable().optional().default(null),
  cv_id: z.string().nullable().optional().default(null),
  ats_score: z.number().int().min(0).max(100).nullable().optional().default(null),
  offer_text: z.string().max(60000).optional().default(''),
  notes: z.string().max(10000).optional().default(''),
});

const updateSchema = createSchema.partial();

applicationsRouter.get('/stats', (_req, res) => {
  res.json(getDashboardStats());
});

applicationsRouter.get('/', (req, res) => {
  const category = typeof req.query.category === 'string' ? req.query.category : '';
  const status = typeof req.query.status === 'string' ? req.query.status : '';
  const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

  const where: string[] = [];
  const params: (string | number)[] = [];

  if (category && ['alternance', 'stage', 'job_etudiant'].includes(category)) {
    where.push('a.category = ?');
    params.push(category);
  }
  if (
    status &&
    ['a_postuler', 'postule', 'entretien', 'positif', 'negatif', 'sans_reponse'].includes(status)
  ) {
    where.push('a.status = ?');
    params.push(status);
  }
  if (q) {
    where.push(
      '(LOWER(a.company) LIKE ? OR LOWER(a.role) LIKE ? OR LOWER(a.location) LIKE ? OR LOWER(a.notes) LIKE ?)'
    );
    const like = `%${q}%`;
    params.push(like, like, like, like);
  }

  const sql = `
    SELECT a.*, c.name AS cv_name
    FROM applications a
    LEFT JOIN cvs c ON c.id = a.cv_id
    ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
    ORDER BY COALESCE(a.applied_at, a.created_at) DESC, a.updated_at DESC
  `;

  const rows = db.prepare(sql).all(...params);
  res.json({ items: rows });
});

applicationsRouter.get('/:id', (req, res) => {
  const row = db
    .prepare(
      `SELECT a.*, c.name AS cv_name
       FROM applications a
       LEFT JOIN cvs c ON c.id = a.cv_id
       WHERE a.id = ?`
    )
    .get(req.params.id);
  if (!row) {
    res.status(404).json({ error: 'Candidature introuvable.' });
    return;
  }
  res.json(row);
});

applicationsRouter.post('/', (req, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Données invalides', details: parsed.error.flatten() });
    return;
  }
  const d = parsed.data;
  const id = newId();
  const now = nowIso();
  const appliedAt =
    d.applied_at ?? (d.status !== 'a_postuler' ? now.slice(0, 10) : null);

  db.prepare(
    `INSERT INTO applications (
      id, company, role, category, status, location, work_mode, url,
      applied_at, response_at, cv_id, ats_score, offer_text, notes, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    d.company.trim(),
    d.role.trim(),
    d.category,
    d.status,
    d.location.trim(),
    d.work_mode.trim(),
    d.url.trim(),
    appliedAt,
    d.response_at,
    d.cv_id || null,
    d.ats_score,
    d.offer_text,
    d.notes,
    now,
    now
  );

  const created = db
    .prepare(
      `SELECT a.*, c.name AS cv_name
       FROM applications a LEFT JOIN cvs c ON c.id = a.cv_id
       WHERE a.id = ?`
    )
    .get(id);
  res.status(201).json(created);
});

applicationsRouter.patch('/:id', (req, res) => {
  const existing = db
    .prepare('SELECT * FROM applications WHERE id = ?')
    .get(req.params.id) as ApplicationRow | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Candidature introuvable.' });
    return;
  }

  const parsed = updateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Données invalides', details: parsed.error.flatten() });
    return;
  }

  const patch = parsed.data;
  const now = nowIso();

  let responseAt = patch.response_at !== undefined ? patch.response_at : existing.response_at;
  if (
    patch.status &&
    ['entretien', 'positif', 'negatif'].includes(patch.status) &&
    !responseAt
  ) {
    responseAt = now.slice(0, 10);
  }

  db.prepare(
    `UPDATE applications SET
      company = ?, role = ?, category = ?, status = ?, location = ?, work_mode = ?,
      url = ?, applied_at = ?, response_at = ?, cv_id = ?, ats_score = ?,
      offer_text = ?, notes = ?, updated_at = ?
     WHERE id = ?`
  ).run(
    patch.company !== undefined ? patch.company.trim() : existing.company,
    patch.role !== undefined ? patch.role.trim() : existing.role,
    patch.category ?? existing.category,
    patch.status ?? existing.status,
    patch.location !== undefined ? patch.location.trim() : existing.location,
    patch.work_mode !== undefined ? patch.work_mode.trim() : existing.work_mode,
    patch.url !== undefined ? patch.url.trim() : existing.url,
    patch.applied_at !== undefined ? patch.applied_at : existing.applied_at,
    responseAt,
    patch.cv_id !== undefined ? patch.cv_id || null : existing.cv_id,
    patch.ats_score !== undefined ? patch.ats_score : existing.ats_score,
    patch.offer_text !== undefined ? patch.offer_text : existing.offer_text,
    patch.notes !== undefined ? patch.notes : existing.notes,
    now,
    req.params.id
  );

  const updated = db
    .prepare(
      `SELECT a.*, c.name AS cv_name
       FROM applications a LEFT JOIN cvs c ON c.id = a.cv_id
       WHERE a.id = ?`
    )
    .get(req.params.id);
  res.json(updated);
});

applicationsRouter.delete('/:id', (req, res) => {
  const result = db.prepare('DELETE FROM applications WHERE id = ?').run(req.params.id);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Candidature introuvable.' });
    return;
  }
  res.json({ ok: true });
});
