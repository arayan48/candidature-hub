import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

export type ApplicationCategory = 'alternance' | 'stage' | 'job_etudiant';
export type CvCategory = ApplicationCategory | 'general';
export type ApplicationStatus =
  | 'a_postuler'
  | 'postule'
  | 'entretien'
  | 'positif'
  | 'negatif'
  | 'sans_reponse';

export type McpScope =
  | 'read:applications'
  | 'write:applications'
  | 'read:cvs'
  | 'write:cvs'
  | 'run:ats';

export const ALL_MCP_SCOPES: McpScope[] = [
  'read:applications',
  'write:applications',
  'read:cvs',
  'write:cvs',
  'run:ats',
];

export interface SavedCvRow {
  id: string;
  name: string;
  category: CvCategory;
  file_name: string | null;
  content_text: string;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface ApplicationRow {
  id: string;
  company: string;
  role: string;
  category: ApplicationCategory;
  status: ApplicationStatus;
  location: string;
  work_mode: string;
  url: string;
  applied_at: string | null;
  response_at: string | null;
  cv_id: string | null;
  ats_score: number | null;
  offer_text: string;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface McpTokenRow {
  id: string;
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

  CREATE TABLE IF NOT EXISTS cvs (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'general',
    file_name TEXT,
    content_text TEXT NOT NULL,
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS applications (
    id TEXT PRIMARY KEY,
    company TEXT NOT NULL,
    role TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'alternance',
    status TEXT NOT NULL DEFAULT 'postule',
    location TEXT NOT NULL DEFAULT '',
    work_mode TEXT NOT NULL DEFAULT '',
    url TEXT NOT NULL DEFAULT '',
    applied_at TEXT,
    response_at TEXT,
    cv_id TEXT REFERENCES cvs(id) ON DELETE SET NULL,
    ats_score INTEGER,
    offer_text TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS mcp_tokens (
    id TEXT PRIMARY KEY,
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
    token_id TEXT,
    token_name TEXT NOT NULL,
    tool_name TEXT NOT NULL,
    status TEXT NOT NULL,
    summary TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_applications_category ON applications(category);
  CREATE INDEX IF NOT EXISTS idx_applications_status ON applications(status);
  CREATE INDEX IF NOT EXISTS idx_mcp_audit_created ON mcp_audit_logs(created_at DESC);
`);

export function getSetting(key: string): string | null {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as
    | { value: string }
    | undefined;
  return row ? row.value : null;
}

export function setSetting(key: string, value: string): void {
  db.prepare(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
  ).run(key, value);
}

export function newId(): string {
  return crypto.randomUUID();
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function getDashboardStats() {
  const rows = db.prepare('SELECT category, status FROM applications').all() as {
    category: ApplicationCategory;
    status: ApplicationStatus;
  }[];

  const byCategory: Record<ApplicationCategory, number> = {
    alternance: 0,
    stage: 0,
    job_etudiant: 0,
  };
  const byStatus: Record<ApplicationStatus, number> = {
    a_postuler: 0,
    postule: 0,
    entretien: 0,
    positif: 0,
    negatif: 0,
    sans_reponse: 0,
  };

  for (const r of rows) {
    if (r.category in byCategory) byCategory[r.category]++;
    if (r.status in byStatus) byStatus[r.status]++;
  }

  const total = rows.length;
  const sent = total - byStatus.a_postuler;
  const responded = byStatus.entretien + byStatus.positif + byStatus.negatif;
  const responseRate = sent > 0 ? Math.round((responded / sent) * 100) : 0;

  const cvCountRow = db.prepare('SELECT COUNT(*) as count FROM cvs').get() as { count: number };

  return {
    total,
    sent,
    responded,
    responseRate,
    cvCount: cvCountRow.count,
    byCategory,
    byStatus,
  };
}

export function logMcpAudit(params: {
  tokenId: string | null;
  tokenName: string;
  toolName: string;
  status: 'ok' | 'denied' | 'error';
  summary?: string;
}): void {
  db.prepare(
    `INSERT INTO mcp_audit_logs (id, token_id, token_name, tool_name, status, summary, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    newId(),
    params.tokenId,
    params.tokenName,
    params.toolName,
    params.status,
    params.summary ?? '',
    nowIso()
  );
}
