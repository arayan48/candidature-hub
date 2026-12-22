import { Router } from 'express';
import { z } from 'zod';
import type { AuthenticatedRequest } from '../auth.js';
import {
  addDaysIsoDate,
  addTimelineEvent,
  type ApplicationRow,
  db,
  DEFAULT_CHECKLIST,
  getAnalyticsForUser,
  newId,
  nowIso,
} from '../db.js';

export const applicationsRouter = Router();

const categoryEnum = z.enum(['alternance', 'stage', 'job_etudiant', 'cdi_cdd']);
const priorityEnum = z.enum(['haute', 'normale', 'basse']);
const statusEnum = z.enum([
  'a_postuler',
  'postule',
  'relance',
  'entretien_rh',
  'entretien_tech',
  'positif',
  'negatif',
  'sans_reponse',
]);

const checklistItemSchema = z.object({
  id: z.string(),
  label: z.string(),
  done: z.boolean(),
});

const createSchema = z.object({
  company: z.string().min(1, 'Entreprise requise').max(140),
  role: z.string().min(1, 'Poste requis').max(180),
  category: categoryEnum.default('alternance'),
  status: statusEnum.default('postule'),
  priority: priorityEnum.default('normale'),
  location: z.string().max(140).optional().default(''),
  work_mode: z.string().max(60).optional().default(''),
  salary: z.string().max(80).optional().default(''),
  rhythm: z.string().max(80).optional().default(''),
  start_date: z.string().max(40).optional().default(''),
  url: z.string().max(500).optional().default(''),
  applied_at: z.string().nullable().optional().default(null),
  response_at: z.string().nullable().optional().default(null),
  next_followup_at: z.string().nullable().optional().default(null),
  cv_id: z.string().nullable().optional().default(null),
  letter_id: z.string().nullable().optional().default(null),
  ats_score: z.number().int().min(0).max(100).nullable().optional().default(null),
  offer_text: z.string().max(60000).optional().default(''),
  notes: z.string().max(15000).optional().default(''),
  checklist: z.array(checklistItemSchema).optional(),
});

const updateSchema = createSchema.partial().extend({
  followup_count: z.number().int().min(0).optional(),
});

function hydrateRow(row: Record<string, unknown>) {
  let checklist = DEFAULT_CHECKLIST;
  try {
    const parsed = JSON.parse(String(row.checklist_json || '[]'));
    if (Array.isArray(parsed) && parsed.length > 0) checklist = parsed;
  } catch {
    checklist = DEFAULT_CHECKLIST;
  }
  const { checklist_json: _ignored, ...rest } = row;
  return { ...rest, checklist };
}

applicationsRouter.get('/analytics', (req: AuthenticatedRequest, res) => {
  res.json(getAnalyticsForUser(req.user!.id));
});

applicationsRouter.get('/export/csv', (req: AuthenticatedRequest, res) => {
  const rows = db
    .prepare(
      `SELECT a.company, a.role, a.category, a.status, a.priority, a.location, a.work_mode,
              a.salary, a.rhythm, a.applied_at, a.response_at, a.next_followup_at,
              a.ats_score, c.name AS cv_name, a.url, a.notes
       FROM applications a
       LEFT JOIN cvs c ON c.id = a.cv_id
       WHERE a.user_id = ?
       ORDER BY COALESCE(a.applied_at, a.created_at) DESC`
    )
    .all(req.user!.id) as Record<string, unknown>[];

  const headers = [
    'Entreprise',
    'Poste',
    'Type',
    'Statut',
    'Priorite',
    'Lieu',
    'Mode',
    'Remuneration',
    'Rythme',
    'Date_candidature',
    'Date_reponse',
    'Prochaine_relance',
    'Score_ATS',
    'CV',
    'Lien',
    'Notes',
  ];

  const esc = (v: unknown) => {
    const s = v === null || v === undefined ? '' : String(v);
    if (/[",\n\r;]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };

  const keys = [
    'company',
    'role',
    'category',
    'status',
    'priority',
    'location',
    'work_mode',
    'salary',
    'rhythm',
    'applied_at',
    'response_at',
    'next_followup_at',
    'ats_score',
    'cv_name',
    'url',
    'notes',
  ];

  const lines = [
    headers.join(';'),
    ...rows.map((r) => keys.map((k) => esc(r[k])).join(';')),
  ];

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="candidatures-${nowIso().slice(0, 10)}.csv"`
  );
  res.send('\uFEFF' + lines.join('\r\n'));
});

applicationsRouter.get('/', (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  const category = typeof req.query.category === 'string' ? req.query.category : '';
  const status = typeof req.query.status === 'string' ? req.query.status : '';
  const priority = typeof req.query.priority === 'string' ? req.query.priority : '';
  const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

  const where = ['a.user_id = ?'];
  const params: (string | number)[] = [userId];

  if (category && ['alternance', 'stage', 'job_etudiant', 'cdi_cdd'].includes(category)) {
    where.push('a.category = ?');
    params.push(category);
  }
  if (
    status &&
    [
      'a_postuler',
      'postule',
      'relance',
      'entretien_rh',
      'entretien_tech',
      'positif',
      'negatif',
      'sans_reponse',
    ].includes(status)
  ) {
    where.push('a.status = ?');
    params.push(status);
  }
  if (priority && ['haute', 'normale', 'basse'].includes(priority)) {
    where.push('a.priority = ?');
    params.push(priority);
  }
  if (q) {
    where.push(
      '(LOWER(a.company) LIKE ? OR LOWER(a.role) LIKE ? OR LOWER(a.location) LIKE ? OR LOWER(a.notes) LIKE ?)'
    );
    const like = `%${q}%`;
    params.push(like, like, like, like);
  }

  const rows = db
    .prepare(
      `SELECT a.*, c.name AS cv_name, l.name AS letter_name,
              (SELECT COUNT(*) FROM contacts ct WHERE ct.application_id = a.id) AS contacts_count,
              (SELECT COUNT(*) FROM interviews iv WHERE iv.application_id = a.id AND iv.completed = 0) AS upcoming_interviews_count
       FROM applications a
       LEFT JOIN cvs c ON c.id = a.cv_id
       LEFT JOIN cover_letters l ON l.id = a.letter_id
       WHERE ${where.join(' AND ')}
       ORDER BY COALESCE(a.applied_at, a.created_at) DESC, a.updated_at DESC`
    )
    .all(...params) as Record<string, unknown>[];

  res.json({ items: rows.map(hydrateRow) });
});

applicationsRouter.get('/:id', (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  const row = db
    .prepare(
      `SELECT a.*, c.name AS cv_name, l.name AS letter_name
       FROM applications a
       LEFT JOIN cvs c ON c.id = a.cv_id
       LEFT JOIN cover_letters l ON l.id = a.letter_id
       WHERE a.id = ? AND a.user_id = ?`
    )
    .get(req.params.id, userId) as Record<string, unknown> | undefined;

  if (!row) {
    res.status(404).json({ error: 'Candidature introuvable.' });
    return;
  }

  const contacts = db
    .prepare('SELECT * FROM contacts WHERE application_id = ? AND user_id = ? ORDER BY created_at DESC')
    .all(req.params.id, userId);
  const interviews = db
    .prepare('SELECT * FROM interviews WHERE application_id = ? AND user_id = ? ORDER BY scheduled_at ASC')
    .all(req.params.id, userId);
  const timeline = db
    .prepare('SELECT * FROM timeline_events WHERE application_id = ? AND user_id = ? ORDER BY created_at DESC')
    .all(req.params.id, userId);

  res.json({
    ...hydrateRow(row),
    contacts,
    interviews,
    timeline,
  });
});

applicationsRouter.post('/', (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Données invalides' });
    return;
  }
  const d = parsed.data;
  const id = newId();
  const now = nowIso();
  const appliedAt = d.applied_at ?? (d.status !== 'a_postuler' ? now.slice(0, 10) : null);
  const nextFollowup =
    d.next_followup_at ??
    (appliedAt && d.status === 'postule'
      ? addDaysIsoDate(appliedAt, req.user!.followup_days || 7)
      : null);

  const checklistJson = JSON.stringify(
    d.checklist && d.checklist.length > 0 ? d.checklist : DEFAULT_CHECKLIST
  );

  db.prepare(
    `INSERT INTO applications (
      id, user_id, company, role, category, status, priority, location, work_mode,
      salary, rhythm, start_date, url, applied_at, response_at, next_followup_at,
      followup_count, cv_id, letter_id, ats_score, offer_text, notes, checklist_json,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    userId,
    d.company.trim(),
    d.role.trim(),
    d.category,
    d.status,
    d.priority,
    d.location.trim(),
    d.work_mode.trim(),
    d.salary.trim(),
    d.rhythm.trim(),
    d.start_date.trim(),
    d.url.trim(),
    appliedAt,
    d.response_at,
    nextFollowup,
    d.cv_id || null,
    d.letter_id || null,
    d.ats_score,
    d.offer_text,
    d.notes,
    checklistJson,
    now,
    now
  );

  addTimelineEvent(
    userId,
    id,
    'created',
    d.status === 'a_postuler'
      ? `Offre ajoutée à la liste (${d.company.trim()})`
      : `Candidature envoyée chez ${d.company.trim()}`
  );

  const created = db
    .prepare(
      `SELECT a.*, c.name AS cv_name, l.name AS letter_name
       FROM applications a
       LEFT JOIN cvs c ON c.id = a.cv_id
       LEFT JOIN cover_letters l ON l.id = a.letter_id
       WHERE a.id = ?`
    )
    .get(id) as Record<string, unknown>;
  res.status(201).json(hydrateRow(created));
});

applicationsRouter.patch('/:id', (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  const existing = db
    .prepare('SELECT * FROM applications WHERE id = ? AND user_id = ?')
    .get(req.params.id, userId) as ApplicationRow | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Candidature introuvable.' });
    return;
  }

  const parsed = updateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Données invalides' });
    return;
  }

  const p = parsed.data;
  const now = nowIso();
  const nextStatus = p.status ?? existing.status;

  let appliedAt = p.applied_at !== undefined ? p.applied_at : existing.applied_at;
  if (existing.status === 'a_postuler' && nextStatus !== 'a_postuler' && !appliedAt) {
    appliedAt = now.slice(0, 10);
  }

  let responseAt = p.response_at !== undefined ? p.response_at : existing.response_at;
  if (
    p.status &&
    ['entretien_rh', 'entretien_tech', 'positif', 'negatif'].includes(p.status) &&
    !responseAt
  ) {
    responseAt = now.slice(0, 10);
  }

  let nextFollowup =
    p.next_followup_at !== undefined ? p.next_followup_at : existing.next_followup_at;
  if (p.status && ['positif', 'negatif', 'sans_reponse'].includes(p.status)) {
    nextFollowup = null;
  }

  const checklistJson =
    p.checklist !== undefined ? JSON.stringify(p.checklist) : existing.checklist_json;

  db.prepare(
    `UPDATE applications SET
      company = ?, role = ?, category = ?, status = ?, priority = ?, location = ?, work_mode = ?,
      salary = ?, rhythm = ?, start_date = ?, url = ?, applied_at = ?, response_at = ?,
      next_followup_at = ?, followup_count = ?, cv_id = ?, letter_id = ?, ats_score = ?,
      offer_text = ?, notes = ?, checklist_json = ?, updated_at = ?
     WHERE id = ? AND user_id = ?`
  ).run(
    p.company !== undefined ? p.company.trim() : existing.company,
    p.role !== undefined ? p.role.trim() : existing.role,
    p.category ?? existing.category,
    nextStatus,
    p.priority ?? existing.priority,
    p.location !== undefined ? p.location.trim() : existing.location,
    p.work_mode !== undefined ? p.work_mode.trim() : existing.work_mode,
    p.salary !== undefined ? p.salary.trim() : existing.salary,
    p.rhythm !== undefined ? p.rhythm.trim() : existing.rhythm,
    p.start_date !== undefined ? p.start_date.trim() : existing.start_date,
    p.url !== undefined ? p.url.trim() : existing.url,
    appliedAt,
    responseAt,
    nextFollowup,
    p.followup_count ?? existing.followup_count,
    p.cv_id !== undefined ? p.cv_id || null : existing.cv_id,
    p.letter_id !== undefined ? p.letter_id || null : existing.letter_id,
    p.ats_score !== undefined ? p.ats_score : existing.ats_score,
    p.offer_text !== undefined ? p.offer_text : existing.offer_text,
    p.notes !== undefined ? p.notes : existing.notes,
    checklistJson,
    now,
    req.params.id,
    userId
  );

  if (p.status && p.status !== existing.status) {
    addTimelineEvent(userId, existing.id, 'status', `Statut passé à : ${p.status}`);
  }

  const updated = db
    .prepare(
      `SELECT a.*, c.name AS cv_name, l.name AS letter_name
       FROM applications a
       LEFT JOIN cvs c ON c.id = a.cv_id
       LEFT JOIN cover_letters l ON l.id = a.letter_id
       WHERE a.id = ?`
    )
    .get(req.params.id) as Record<string, unknown>;
  res.json(hydrateRow(updated));
});

// Marquer une relance effectuée (incrémente followup_count + reprogramme la suivante)
applicationsRouter.post('/:id/followup', (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  const existing = db
    .prepare('SELECT * FROM applications WHERE id = ? AND user_id = ?')
    .get(req.params.id, userId) as ApplicationRow | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Candidature introuvable.' });
    return;
  }
  const today = nowIso().slice(0, 10);
  const nextDays = Number(req.body?.next_days) || req.user!.followup_days || 7;
  const nextFollowup = addDaysIsoDate(today, nextDays);
  const nextCount = existing.followup_count + 1;
  const nextStatus = existing.status === 'postule' ? 'relance' : existing.status;

  db.prepare(
    `UPDATE applications SET status = ?, followup_count = ?, next_followup_at = ?, updated_at = ?
     WHERE id = ? AND user_id = ?`
  ).run(nextStatus, nextCount, nextFollowup, nowIso(), existing.id, userId);

  addTimelineEvent(
    userId,
    existing.id,
    'followup',
    `Relance n°${nextCount} envoyée (prochaine prévue le ${nextFollowup})`
  );

  const updated = db.prepare('SELECT * FROM applications WHERE id = ?').get(existing.id) as Record<
    string,
    unknown
  >;
  res.json(hydrateRow(updated));
});

applicationsRouter.delete('/:id', (req: AuthenticatedRequest, res) => {
  const result = db
    .prepare('DELETE FROM applications WHERE id = ? AND user_id = ?')
    .run(req.params.id, req.user!.id);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Candidature introuvable.' });
    return;
  }
  res.json({ ok: true });
});

// Contacts d'une candidature
applicationsRouter.post('/:id/contacts', (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  const app = db
    .prepare('SELECT id FROM applications WHERE id = ? AND user_id = ?')
    .get(req.params.id, userId);
  if (!app) {
    res.status(404).json({ error: 'Candidature introuvable.' });
    return;
  }
  const schema = z.object({
    name: z.string().trim().min(1).max(120),
    role: z.string().trim().max(120).optional().default(''),
    email: z.string().trim().max(160).optional().default(''),
    phone: z.string().trim().max(40).optional().default(''),
    linkedin: z.string().trim().max(300).optional().default(''),
    notes: z.string().trim().max(2000).optional().default(''),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Contact invalide.' });
    return;
  }
  const id = newId();
  const d = parsed.data;
  db.prepare(
    `INSERT INTO contacts (id, user_id, application_id, name, role, email, phone, linkedin, notes, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(id, userId, req.params.id, d.name, d.role, d.email, d.phone, d.linkedin, d.notes, nowIso());

  addTimelineEvent(userId, req.params.id, 'contact', `Contact ajouté : ${d.name}`);
  const created = db.prepare('SELECT * FROM contacts WHERE id = ?').get(id);
  res.status(201).json(created);
});

applicationsRouter.delete('/:id/contacts/:contactId', (req: AuthenticatedRequest, res) => {
  db.prepare('DELETE FROM contacts WHERE id = ? AND application_id = ? AND user_id = ?').run(
    req.params.contactId,
    req.params.id,
    req.user!.id
  );
  res.json({ ok: true });
});
