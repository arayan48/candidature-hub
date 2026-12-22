import { Router } from 'express';
import { z } from 'zod';
import type { AuthenticatedRequest } from '../auth.js';
import { addTimelineEvent, db, type InterviewRow, newId, nowIso } from '../db.js';

export const interviewsRouter = Router();

const createInterviewSchema = z.object({
  application_id: z.string().min(1),
  title: z.string().trim().min(1, 'Titre requis').max(160),
  interview_type: z.enum(['rh', 'technique', 'manager', 'test', 'autre']).default('rh'),
  scheduled_at: z.string().min(10, 'Date et heure requises'),
  duration_min: z.number().int().min(10).max(480).default(45),
  location_or_link: z.string().trim().max(400).optional().default(''),
  prep_notes: z.string().max(10000).optional().default(''),
  feedback: z.string().max(10000).optional().default(''),
});

const updateInterviewSchema = createInterviewSchema.partial().extend({
  completed: z.boolean().optional(),
});

interviewsRouter.get('/', (req: AuthenticatedRequest, res) => {
  const rows = db
    .prepare(
      `SELECT i.*, a.company, a.role, a.category
       FROM interviews i
       JOIN applications a ON a.id = i.application_id
       WHERE i.user_id = ?
       ORDER BY i.completed ASC, i.scheduled_at ASC`
    )
    .all(req.user!.id);
  res.json({ items: rows });
});

interviewsRouter.post('/', (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  const parsed = createInterviewSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Données invalides' });
    return;
  }
  const d = parsed.data;
  const app = db
    .prepare('SELECT id, company, status FROM applications WHERE id = ? AND user_id = ?')
    .get(d.application_id, userId) as { id: string; company: string; status: string } | undefined;
  if (!app) {
    res.status(404).json({ error: 'Candidature introuvable.' });
    return;
  }

  const id = newId();
  db.prepare(
    `INSERT INTO interviews (
      id, user_id, application_id, title, interview_type, scheduled_at,
      duration_min, location_or_link, prep_notes, feedback, completed, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`
  ).run(
    id,
    userId,
    d.application_id,
    d.title,
    d.interview_type,
    d.scheduled_at,
    d.duration_min,
    d.location_or_link,
    d.prep_notes,
    d.feedback,
    nowIso()
  );

  // Passe automatiquement la candidature en entretien si elle était encore en postulé/relancé
  if (['a_postuler', 'postule', 'relance'].includes(app.status)) {
    const nextStatus = d.interview_type === 'technique' ? 'entretien_tech' : 'entretien_rh';
    db.prepare('UPDATE applications SET status = ?, updated_at = ? WHERE id = ?').run(
      nextStatus,
      nowIso(),
      app.id
    );
  }

  addTimelineEvent(userId, app.id, 'interview', `Entretien planifié : ${d.title}`);

  const created = db
    .prepare(
      `SELECT i.*, a.company, a.role, a.category
       FROM interviews i JOIN applications a ON a.id = i.application_id
       WHERE i.id = ?`
    )
    .get(id);
  res.status(201).json(created);
});

interviewsRouter.patch('/:id', (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  const existing = db
    .prepare('SELECT * FROM interviews WHERE id = ? AND user_id = ?')
    .get(req.params.id, userId) as InterviewRow | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Entretien introuvable.' });
    return;
  }
  const parsed = updateInterviewSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Données invalides.' });
    return;
  }
  const p = parsed.data;
  db.prepare(
    `UPDATE interviews SET
      title = ?, interview_type = ?, scheduled_at = ?, duration_min = ?,
      location_or_link = ?, prep_notes = ?, feedback = ?, completed = ?
     WHERE id = ? AND user_id = ?`
  ).run(
    p.title ?? existing.title,
    p.interview_type ?? existing.interview_type,
    p.scheduled_at ?? existing.scheduled_at,
    p.duration_min ?? existing.duration_min,
    p.location_or_link ?? existing.location_or_link,
    p.prep_notes ?? existing.prep_notes,
    p.feedback ?? existing.feedback,
    p.completed !== undefined ? (p.completed ? 1 : 0) : existing.completed,
    existing.id,
    userId
  );

  const updated = db
    .prepare(
      `SELECT i.*, a.company, a.role, a.category
       FROM interviews i JOIN applications a ON a.id = i.application_id
       WHERE i.id = ?`
    )
    .get(existing.id);
  res.json(updated);
});

interviewsRouter.delete('/:id', (req: AuthenticatedRequest, res) => {
  db.prepare('DELETE FROM interviews WHERE id = ? AND user_id = ?').run(
    req.params.id,
    req.user!.id
  );
  res.json({ ok: true });
});

// Export calendrier .ics (compatible Apple Calendar, Google Calendar, Outlook)
interviewsRouter.get('/:id/ics', (req: AuthenticatedRequest, res) => {
  const row = db
    .prepare(
      `SELECT i.*, a.company, a.role
       FROM interviews i JOIN applications a ON a.id = i.application_id
       WHERE i.id = ? AND i.user_id = ?`
    )
    .get(req.params.id, req.user!.id) as (InterviewRow & { company: string; role: string }) | undefined;

  if (!row) {
    res.status(404).json({ error: 'Entretien introuvable.' });
    return;
  }

  const start = new Date(row.scheduled_at);
  const end = new Date(start.getTime() + row.duration_min * 60000);
  const toIcsDate = (d: Date) =>
    d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Candidature Hub//FR',
    'BEGIN:VEVENT',
    `UID:${row.id}@candidature-hub`,
    `DTSTAMP:${toIcsDate(new Date())}`,
    `DTSTART:${toIcsDate(start)}`,
    `DTEND:${toIcsDate(end)}`,
    `SUMMARY:${esc(`${row.title} — ${row.company}`)}`,
    `DESCRIPTION:${esc(`Poste : ${row.role}\n\n${row.prep_notes || ''}`)}`,
    row.location_or_link ? `LOCATION:${esc(row.location_or_link)}` : '',
    'END:VEVENT',
    'END:VCALENDAR',
  ]
    .filter(Boolean)
    .join('\r\n');

  res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="entretien-${row.company.replace(/[^a-z0-9]/gi, '_')}.ics"`);
  res.send(ics);
});
