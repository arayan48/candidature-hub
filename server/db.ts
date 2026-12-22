import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

export type ApplicationCategory = 'alternance' | 'stage' | 'job_etudiant' | 'cdi_cdd';
export type CvCategory = ApplicationCategory | 'general';
export type ApplicationPriority = 'haute' | 'normale' | 'basse';
export type ApplicationStatus =
  | 'a_postuler'
  | 'postule'
  | 'relance'
  | 'entretien_rh'
  | 'entretien_tech'
  | 'positif'
  | 'negatif'
  | 'sans_reponse';

export type McpScope =
  | 'read:applications'
  | 'write:applications'
  | 'read:cvs'
  | 'write:cvs'
  | 'read:letters'
  | 'write:letters'
  | 'read:interviews'
  | 'write:interviews'
  | 'run:ats';

export const ALL_MCP_SCOPES: McpScope[] = [
  'read:applications',
  'write:applications',
  'read:cvs',
  'write:cvs',
  'read:letters',
  'write:letters',
  'read:interviews',
  'write:interviews',
  'run:ats',
];

export interface UserRow {
  id: string;
  email: string;
  name: string;
  password_hash: string | null;
  password_salt: string | null;
  avatar_url: string | null;
  role: 'admin' | 'user';
  weekly_goal: number;
  followup_days: number;
  totp_secret: string | null;
  totp_enabled: number;
  backup_codes_json: string;
  created_at: string;
  updated_at: string;
}

export interface OAuthAccountRow {
  id: string;
  user_id: string;
  provider: 'google' | 'github';
  provider_account_id: string;
  provider_email: string | null;
  created_at: string;
}

export interface SessionRow {
  id: string;
  user_id: string;
  token_hash: string;
  user_agent: string;
  ip_address: string;
  created_at: string;
  expires_at: string;
  last_seen_at: string;
}

export interface SavedCvRow {
  id: string;
  user_id: string;
  name: string;
  category: CvCategory;
  version: string;
  tags: string;
  file_name: string | null;
  content_text: string;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface CoverLetterRow {
  id: string;
  user_id: string;
  name: string;
  category: CvCategory;
  content_text: string;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface ApplicationRow {
  id: string;
  user_id: string;
  company: string;
  role: string;
  category: ApplicationCategory;
  status: ApplicationStatus;
  priority: ApplicationPriority;
  location: string;
  work_mode: string;
  salary: string;
  rhythm: string;
  start_date: string;
  url: string;
  applied_at: string | null;
  response_at: string | null;
  next_followup_at: string | null;
  followup_count: number;
  cv_id: string | null;
  letter_id: string | null;
  ats_score: number | null;
  offer_text: string;
  notes: string;
  checklist_json: string;
  created_at: string;
  updated_at: string;
}

export interface ContactRow {
  id: string;
  user_id: string;
  application_id: string;
  name: string;
  role: string;
  email: string;
  phone: string;
  linkedin: string;
  notes: string;
  created_at: string;
}

export interface InterviewRow {
  id: string;
  user_id: string;
  application_id: string;
  title: string;
  interview_type: 'rh' | 'technique' | 'manager' | 'test' | 'autre';
  scheduled_at: string;
  duration_min: number;
  location_or_link: string;
  prep_notes: string;
  feedback: string;
  completed: number;
  created_at: string;
}

export interface TimelineEventRow {
  id: string;
  user_id: string;
  application_id: string;
  event_type: string;
  label: string;
  created_at: string;
}

export interface McpTokenRow {
  id: string;
  user_id: string;
  name: string;
  token_prefix: string;
  token_hash: string;
  scopes: string;
  created_at: string;
  expires_at: string | null;
  last_used_at: string | null;
  revoked_at: string | null;
}

export interface McpAuditLogRow {
  id: string;
  user_id: string;
  token_id: string | null;
  token_name: string;
  tool_name: string;
  status: 'ok' | 'denied' | 'error';
  summary: string;
  created_at: string;
}

const DATA_DIR = path.resolve(process.env.DATA_DIR || './data');
fs.mkdirSync(DATA_DIR, { recursive: true });

export const DB_PATH = path.join(DATA_DIR, 'candidature-hub.db');
export const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    password_hash TEXT,
    password_salt TEXT,
    avatar_url TEXT,
    role TEXT NOT NULL DEFAULT 'user',
    weekly_goal INTEGER NOT NULL DEFAULT 5,
    followup_days INTEGER NOT NULL DEFAULT 7,
    totp_secret TEXT,
    totp_enabled INTEGER NOT NULL DEFAULT 0,
    backup_codes_json TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS oauth_accounts (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    provider TEXT NOT NULL,
    provider_account_id TEXT NOT NULL,
    provider_email TEXT,
    created_at TEXT NOT NULL,
    UNIQUE(provider, provider_account_id)
  );

  CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    user_agent TEXT NOT NULL DEFAULT '',
    ip_address TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    last_seen_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS cvs (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'general',
    version TEXT NOT NULL DEFAULT 'v1',
    tags TEXT NOT NULL DEFAULT '',
    file_name TEXT,
    content_text TEXT NOT NULL,
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS cover_letters (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'general',
    content_text TEXT NOT NULL,
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS applications (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    company TEXT NOT NULL,
    role TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'alternance',
    status TEXT NOT NULL DEFAULT 'postule',
    priority TEXT NOT NULL DEFAULT 'normale',
    location TEXT NOT NULL DEFAULT '',
    work_mode TEXT NOT NULL DEFAULT '',
    salary TEXT NOT NULL DEFAULT '',
    rhythm TEXT NOT NULL DEFAULT '',
    start_date TEXT NOT NULL DEFAULT '',
    url TEXT NOT NULL DEFAULT '',
    applied_at TEXT,
    response_at TEXT,
    next_followup_at TEXT,
    followup_count INTEGER NOT NULL DEFAULT 0,
    cv_id TEXT REFERENCES cvs(id) ON DELETE SET NULL,
    letter_id TEXT REFERENCES cover_letters(id) ON DELETE SET NULL,
    ats_score INTEGER,
    offer_text TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    checklist_json TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS contacts (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    application_id TEXT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT '',
    email TEXT NOT NULL DEFAULT '',
    phone TEXT NOT NULL DEFAULT '',
    linkedin TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS interviews (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    application_id TEXT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    interview_type TEXT NOT NULL DEFAULT 'rh',
    scheduled_at TEXT NOT NULL,
    duration_min INTEGER NOT NULL DEFAULT 45,
    location_or_link TEXT NOT NULL DEFAULT '',
    prep_notes TEXT NOT NULL DEFAULT '',
    feedback TEXT NOT NULL DEFAULT '',
    completed INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS timeline_events (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    application_id TEXT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
    event_type TEXT NOT NULL,
    label TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS mcp_tokens (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    token_prefix TEXT NOT NULL,
    token_hash TEXT NOT NULL UNIQUE,
    scopes TEXT NOT NULL,
    created_at TEXT NOT NULL,
    expires_at TEXT,
    last_used_at TEXT,
    revoked_at TEXT
  );

  CREATE TABLE IF NOT EXISTS mcp_audit_logs (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_id TEXT,
    token_name TEXT NOT NULL,
    tool_name TEXT NOT NULL,
    status TEXT NOT NULL,
    summary TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_apps_user ON applications(user_id);
  CREATE INDEX IF NOT EXISTS idx_apps_status ON applications(user_id, status);
  CREATE INDEX IF NOT EXISTS idx_cvs_user ON cvs(user_id);
  CREATE INDEX IF NOT EXISTS idx_letters_user ON cover_letters(user_id);
  CREATE INDEX IF NOT EXISTS idx_interviews_user ON interviews(user_id, scheduled_at);
  CREATE INDEX IF NOT EXISTS idx_contacts_app ON contacts(application_id);
  CREATE INDEX IF NOT EXISTS idx_timeline_app ON timeline_events(application_id, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_audit_user ON mcp_audit_logs(user_id, created_at DESC);
`);

// Migrations douces pour les bases existantes
const userCols = (db.prepare('PRAGMA table_info(users)').all() as { name: string }[]).map((c) => c.name);
if (!userCols.includes('totp_secret')) {
  db.exec('ALTER TABLE users ADD COLUMN totp_secret TEXT');
}
if (!userCols.includes('totp_enabled')) {
  db.exec('ALTER TABLE users ADD COLUMN totp_enabled INTEGER NOT NULL DEFAULT 0');
}
if (!userCols.includes('backup_codes_json')) {
  db.exec("ALTER TABLE users ADD COLUMN backup_codes_json TEXT NOT NULL DEFAULT '[]'");
}

export const DEFAULT_CHECKLIST = [
  { id: 'cv', label: 'CV adapté à l’offre', done: false },
  { id: 'letter', label: 'Lettre de motivation rédigée', done: false },
  { id: 'company', label: 'Recherche sur l’entreprise et ses projets', done: false },
  { id: 'questions', label: 'Questions préparées pour le recruteur', done: false },
  { id: 'thanks', label: 'Mail de remerciement post-entretien', done: false },
];

export function newId(): string {
  return crypto.randomUUID();
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function addDaysIsoDate(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function addTimelineEvent(
  userId: string,
  applicationId: string,
  eventType: string,
  label: string
): void {
  db.prepare(
    `INSERT INTO timeline_events (id, user_id, application_id, event_type, label, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(newId(), userId, applicationId, eventType, label, nowIso());
}

export function logMcpAudit(params: {
  userId: string;
  tokenId: string | null;
  tokenName: string;
  toolName: string;
  status: 'ok' | 'denied' | 'error';
  summary?: string;
}): void {
  db.prepare(
    `INSERT INTO mcp_audit_logs (id, user_id, token_id, token_name, tool_name, status, summary, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    newId(),
    params.userId,
    params.tokenId,
    params.tokenName,
    params.toolName,
    params.status,
    params.summary ?? '',
    nowIso()
  );
}

export function getAnalyticsForUser(userId: string) {
  const apps = db
    .prepare(
      `SELECT id, category, status, priority, applied_at, next_followup_at, cv_id, ats_score, created_at
       FROM applications WHERE user_id = ?`
    )
    .all(userId) as {
    id: string;
    category: ApplicationCategory;
    status: ApplicationStatus;
    priority: ApplicationPriority;
    applied_at: string | null;
    next_followup_at: string | null;
    cv_id: string | null;
    ats_score: number | null;
    created_at: string;
  }[];

  const byCategory: Record<ApplicationCategory, number> = {
    alternance: 0,
    stage: 0,
    job_etudiant: 0,
    cdi_cdd: 0,
  };
  const byStatus: Record<ApplicationStatus, number> = {
    a_postuler: 0,
    postule: 0,
    relance: 0,
    entretien_rh: 0,
    entretien_tech: 0,
    positif: 0,
    negatif: 0,
    sans_reponse: 0,
  };

  const today = nowIso().slice(0, 10);
  const startOfWeek = new Date();
  const day = startOfWeek.getDay();
  const diffToMon = (day + 6) % 7;
  startOfWeek.setDate(startOfWeek.getDate() - diffToMon);
  const weekStartStr = startOfWeek.toISOString().slice(0, 10);

  let thisWeekCount = 0;
  let followupsDue = 0;
  const atsPositive: number[] = [];
  const atsNegative: number[] = [];

  // Activité sur les 8 dernières semaines
  const weeklyBuckets: { label: string; start: string; count: number }[] = [];
  for (let i = 7; i >= 0; i--) {
    const d = new Date(startOfWeek);
    d.setDate(d.getDate() - i * 7);
    const iso = d.toISOString().slice(0, 10);
    weeklyBuckets.push({
      label: `S${d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })}`,
      start: iso,
      count: 0,
    });
  }

  for (const a of apps) {
    if (a.category in byCategory) byCategory[a.category]++;
    if (a.status in byStatus) byStatus[a.status]++;

    const refDate = a.applied_at || a.created_at.slice(0, 10);
    if (a.status !== 'a_postuler' && refDate >= weekStartStr) {
      thisWeekCount++;
    }
    if (
      ['postule', 'relance'].includes(a.status) &&
      a.next_followup_at &&
      a.next_followup_at <= today
    ) {
      followupsDue++;
    }
    if (a.ats_score !== null) {
      if (['entretien_rh', 'entretien_tech', 'positif'].includes(a.status)) {
        atsPositive.push(a.ats_score);
      } else if (a.status === 'negatif') {
        atsNegative.push(a.ats_score);
      }
    }

    if (a.status !== 'a_postuler') {
      for (let i = weeklyBuckets.length - 1; i >= 0; i--) {
        if (refDate >= weeklyBuckets[i].start) {
          weeklyBuckets[i].count++;
          break;
        }
      }
    }
  }

  const total = apps.length;
  const sent = total - byStatus.a_postuler;
  const interviewsCount = byStatus.entretien_rh + byStatus.entretien_tech;
  const responded = interviewsCount + byStatus.positif + byStatus.negatif;
  const responseRate = sent > 0 ? Math.round((responded / sent) * 100) : 0;
  const interviewRate = sent > 0 ? Math.round(((interviewsCount + byStatus.positif) / sent) * 100) : 0;

  const cvRows = db
    .prepare('SELECT id, name, category FROM cvs WHERE user_id = ?')
    .all(userId) as { id: string; name: string; category: CvCategory }[];

  const cvPerformance = cvRows.map((cv) => {
    const linked = apps.filter((a) => a.cv_id === cv.id && a.status !== 'a_postuler');
    const positive = linked.filter((a) =>
      ['entretien_rh', 'entretien_tech', 'positif'].includes(a.status)
    ).length;
    const avgAtsVals = linked.map((a) => a.ats_score).filter((v): v is number => v !== null);
    const avgAts = avgAtsVals.length
      ? Math.round(avgAtsVals.reduce((s, n) => s + n, 0) / avgAtsVals.length)
      : null;
    return {
      id: cv.id,
      name: cv.name,
      category: cv.category,
      sent: linked.length,
      interviewsOrOffers: positive,
      conversionRate: linked.length > 0 ? Math.round((positive / linked.length) * 100) : 0,
      avgAts,
    };
  });

  const letterCount = (
    db.prepare('SELECT COUNT(*) as count FROM cover_letters WHERE user_id = ?').get(userId) as {
      count: number;
    }
  ).count;

  const upcomingInterviews = (
    db
      .prepare(
        `SELECT COUNT(*) as count FROM interviews
         WHERE user_id = ? AND completed = 0 AND scheduled_at >= ?`
      )
      .get(userId, nowIso()) as { count: number }
  ).count;

  const userRow = db
    .prepare('SELECT weekly_goal, followup_days FROM users WHERE id = ?')
    .get(userId) as { weekly_goal: number; followup_days: number } | undefined;

  const avg = (arr: number[]) =>
    arr.length ? Math.round(arr.reduce((s, n) => s + n, 0) / arr.length) : null;

  return {
    total,
    sent,
    responded,
    interviewsCount,
    responseRate,
    interviewRate,
    followupsDue,
    upcomingInterviews,
    thisWeekCount,
    weeklyGoal: userRow?.weekly_goal ?? 5,
    followupDays: userRow?.followup_days ?? 7,
    cvCount: cvRows.length,
    letterCount,
    avgAtsPositive: avg(atsPositive),
    avgAtsNegative: avg(atsNegative),
    byCategory,
    byStatus,
    weeklyActivity: weeklyBuckets,
    cvPerformance,
  };
}
