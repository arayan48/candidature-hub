import type { Request, Response } from 'express';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { z } from 'zod';
import { type AuthenticatedMcpToken, verifyMcpBearerToken } from './auth.js';
import {
  addDaysIsoDate,
  addTimelineEvent,
  type ApplicationRow,
  db,
  DEFAULT_CHECKLIST,
  getAnalyticsForUser,
  logMcpAudit,
  type McpScope,
  newId,
  nowIso,
  type SavedCvRow,
} from './db.js';
import { analyzeCv } from '../src/engine/atsAnalyzer.js';
import { getFilterModes } from '../src/engine/presets.js';
import type { FilterModeId } from '../src/engine/types.js';

function checkScope(token: AuthenticatedMcpToken, required: McpScope, toolName: string) {
  if (!token.scopes.includes(required)) {
    logMcpAudit({
      userId: token.userId,
      tokenId: token.id,
      tokenName: token.name,
      toolName,
      status: 'denied',
      summary: `Permission manquante : ${required}`,
    });
    return {
      isError: true,
      content: [
        {
          type: 'text' as const,
          text: JSON.stringify({
            error: `Accès refusé : le token "${token.name}" ne possède pas la permission "${required}".`,
          }),
        },
      ],
    };
  }
  return null;
}

function okAudit(token: AuthenticatedMcpToken, toolName: string, summary: string) {
  logMcpAudit({
    userId: token.userId,
    tokenId: token.id,
    tokenName: token.name,
    toolName,
    status: 'ok',
    summary,
  });
}

function buildMcpServer(token: AuthenticatedMcpToken): McpServer {
  const server = new McpServer({
    name: 'candidature-hub',
    version: '2.0.0',
  });
  const uid = token.userId;

  server.registerTool(
    'get_dashboard_stats',
    {
      title: 'Statistiques des candidatures',
      description: 'Retourne les compteurs, taux de réponse, relances dues et performance des CV.',
      inputSchema: {},
    },
    async () => {
      const denied = checkScope(token, 'read:applications', 'get_dashboard_stats');
      if (denied) return denied;
      const stats = getAnalyticsForUser(uid);
      okAudit(token, 'get_dashboard_stats', `${stats.total} candidatures`);
      return { content: [{ type: 'text', text: JSON.stringify(stats, null, 2) }] };
    }
  );

  server.registerTool(
    'list_applications',
    {
      title: 'Lister les candidatures',
      description: 'Liste les candidatures (alternance, stage, job étudiant, CDI/CDD) avec filtres.',
      inputSchema: {
        category: z.enum(['alternance', 'stage', 'job_etudiant', 'cdi_cdd']).optional(),
        status: z
          .enum([
            'a_postuler',
            'postule',
            'relance',
            'entretien_rh',
            'entretien_tech',
            'positif',
            'negatif',
            'sans_reponse',
          ])
          .optional(),
        search: z.string().optional(),
      },
    },
    async ({ category, status, search }) => {
      const denied = checkScope(token, 'read:applications', 'list_applications');
      if (denied) return denied;

      const where = ['a.user_id = ?'];
      const params: string[] = [uid];
      if (category) {
        where.push('a.category = ?');
        params.push(category);
      }
      if (status) {
        where.push('a.status = ?');
        params.push(status);
      }
      if (search && search.trim()) {
        const like = `%${search.trim().toLowerCase()}%`;
        where.push('(LOWER(a.company) LIKE ? OR LOWER(a.role) LIKE ? OR LOWER(a.location) LIKE ?)');
        params.push(like, like, like);
      }

      const rows = db
        .prepare(
          `SELECT a.id, a.company, a.role, a.category, a.status, a.priority, a.location, a.work_mode,
                  a.salary, a.rhythm, a.url, a.applied_at, a.response_at, a.next_followup_at,
                  a.followup_count, a.cv_id, c.name AS cv_name, a.ats_score, a.notes, a.updated_at
           FROM applications a
           LEFT JOIN cvs c ON c.id = a.cv_id
           WHERE ${where.join(' AND ')}
           ORDER BY COALESCE(a.applied_at, a.created_at) DESC`
        )
        .all(...params);

      okAudit(token, 'list_applications', `${rows.length} résultat(s)`);
      return { content: [{ type: 'text', text: JSON.stringify({ count: rows.length, items: rows }, null, 2) }] };
    }
  );

  server.registerTool(
    'get_application',
    {
      title: 'Détail d’une candidature',
      description: 'Retourne la fiche complète d’une candidature avec contacts, entretiens et historique.',
      inputSchema: { id: z.string().min(1) },
    },
    async ({ id }) => {
      const denied = checkScope(token, 'read:applications', 'get_application');
      if (denied) return denied;
      const app = db
        .prepare('SELECT * FROM applications WHERE id = ? AND user_id = ?')
        .get(id, uid) as ApplicationRow | undefined;
      if (!app) {
        return { isError: true, content: [{ type: 'text', text: 'Candidature introuvable.' }] };
      }
      const contacts = db
        .prepare('SELECT * FROM contacts WHERE application_id = ? AND user_id = ?')
        .all(id, uid);
      const interviews = db
        .prepare('SELECT * FROM interviews WHERE application_id = ? AND user_id = ?')
        .all(id, uid);
      okAudit(token, 'get_application', app.company);
      return { content: [{ type: 'text', text: JSON.stringify({ ...app, contacts, interviews }, null, 2) }] };
    }
  );

  server.registerTool(
    'create_application',
    {
      title: 'Ajouter une candidature',
      description: 'Crée une nouvelle candidature dans le suivi.',
      inputSchema: {
        company: z.string().min(1),
        role: z.string().min(1),
        category: z.enum(['alternance', 'stage', 'job_etudiant', 'cdi_cdd']).default('alternance'),
        status: z
          .enum([
            'a_postuler',
            'postule',
            'relance',
            'entretien_rh',
            'entretien_tech',
            'positif',
            'negatif',
            'sans_reponse',
          ])
          .default('postule'),
        priority: z.enum(['haute', 'normale', 'basse']).default('normale'),
        location: z.string().optional().default(''),
        work_mode: z.string().optional().default(''),
        salary: z.string().optional().default(''),
        rhythm: z.string().optional().default(''),
        url: z.string().optional().default(''),
        cv_id: z.string().nullable().optional().default(null),
        ats_score: z.number().int().min(0).max(100).nullable().optional().default(null),
        offer_text: z.string().optional().default(''),
        notes: z.string().optional().default(''),
      },
    },
    async (args) => {
      const denied = checkScope(token, 'write:applications', 'create_application');
      if (denied) return denied;
      const id = newId();
      const now = nowIso();
      const appliedAt = args.status !== 'a_postuler' ? now.slice(0, 10) : null;
      const nextFollowup = appliedAt && args.status === 'postule' ? addDaysIsoDate(appliedAt, 7) : null;

      db.prepare(
        `INSERT INTO applications (
          id, user_id, company, role, category, status, priority, location, work_mode,
          salary, rhythm, start_date, url, applied_at, response_at, next_followup_at,
          followup_count, cv_id, letter_id, ats_score, offer_text, notes, checklist_json,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?, ?, NULL, ?, 0, ?, NULL, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        uid,
        args.company.trim(),
        args.role.trim(),
        args.category,
        args.status,
        args.priority,
        args.location,
        args.work_mode,
        args.salary,
        args.rhythm,
        args.url,
        appliedAt,
        nextFollowup,
        args.cv_id,
        args.ats_score,
        args.offer_text,
        args.notes,
        JSON.stringify(DEFAULT_CHECKLIST),
        now,
        now
      );

      addTimelineEvent(uid, id, 'created', `Ajoutée via MCP (${args.company.trim()})`);
      okAudit(token, 'create_application', `${args.company} — ${args.role}`);
      const created = db.prepare('SELECT * FROM applications WHERE id = ?').get(id);
      return { content: [{ type: 'text', text: JSON.stringify(created, null, 2) }] };
    }
  );

  server.registerTool(
    'update_application',
    {
      title: 'Mettre à jour une candidature',
      description: 'Modifie le statut, la priorité, le score ATS, la relance ou les notes d’une candidature.',
      inputSchema: {
        id: z.string().min(1),
        status: z
          .enum([
            'a_postuler',
            'postule',
            'relance',
            'entretien_rh',
            'entretien_tech',
            'positif',
            'negatif',
            'sans_reponse',
          ])
          .optional(),
        priority: z.enum(['haute', 'normale', 'basse']).optional(),
        ats_score: z.number().int().min(0).max(100).nullable().optional(),
        cv_id: z.string().nullable().optional(),
        next_followup_at: z.string().nullable().optional(),
        notes: z.string().optional(),
      },
    },
    async (args) => {
      const denied = checkScope(token, 'write:applications', 'update_application');
      if (denied) return denied;
      const existing = db
        .prepare('SELECT * FROM applications WHERE id = ? AND user_id = ?')
        .get(args.id, uid) as ApplicationRow | undefined;
      if (!existing) {
        return { isError: true, content: [{ type: 'text', text: 'Candidature introuvable.' }] };
      }
      const now = nowIso();
      let responseAt = existing.response_at;
      if (
        args.status &&
        ['entretien_rh', 'entretien_tech', 'positif', 'negatif'].includes(args.status) &&
        !responseAt
      ) {
        responseAt = now.slice(0, 10);
      }

      db.prepare(
        `UPDATE applications SET status = ?, priority = ?, ats_score = ?, cv_id = ?,
         next_followup_at = ?, notes = ?, response_at = ?, updated_at = ?
         WHERE id = ? AND user_id = ?`
      ).run(
        args.status ?? existing.status,
        args.priority ?? existing.priority,
        args.ats_score !== undefined ? args.ats_score : existing.ats_score,
        args.cv_id !== undefined ? args.cv_id : existing.cv_id,
        args.next_followup_at !== undefined ? args.next_followup_at : existing.next_followup_at,
        args.notes !== undefined ? args.notes : existing.notes,
        responseAt,
        now,
        args.id,
        uid
      );

      if (args.status && args.status !== existing.status) {
        addTimelineEvent(uid, existing.id, 'status', `Statut mis à jour via MCP : ${args.status}`);
      }
      okAudit(token, 'update_application', `${existing.company} -> ${args.status ?? existing.status}`);
      const updated = db.prepare('SELECT * FROM applications WHERE id = ?').get(args.id);
      return { content: [{ type: 'text', text: JSON.stringify(updated, null, 2) }] };
    }
  );

  server.registerTool(
    'delete_application',
    {
      title: 'Supprimer une candidature',
      description: 'Supprime définitivement une candidature.',
      inputSchema: { id: z.string().min(1) },
    },
    async ({ id }) => {
      const denied = checkScope(token, 'write:applications', 'delete_application');
      if (denied) return denied;
      const res = db.prepare('DELETE FROM applications WHERE id = ? AND user_id = ?').run(id, uid);
      if (res.changes === 0) {
        return { isError: true, content: [{ type: 'text', text: 'Candidature introuvable.' }] };
      }
      okAudit(token, 'delete_application', id);
      return { content: [{ type: 'text', text: JSON.stringify({ deleted: true, id }) }] };
    }
  );

  server.registerTool(
    'list_followups_due',
    {
      title: 'Candidatures à relancer',
      description: 'Liste les candidatures en attente dont la date de relance est atteinte ou dépassée.',
      inputSchema: {},
    },
    async () => {
      const denied = checkScope(token, 'read:applications', 'list_followups_due');
      if (denied) return denied;
      const today = nowIso().slice(0, 10);
      const rows = db
        .prepare(
          `SELECT id, company, role, category, status, applied_at, next_followup_at, followup_count, url
           FROM applications
           WHERE user_id = ? AND status IN ('postule', 'relance')
             AND next_followup_at IS NOT NULL AND next_followup_at <= ?
           ORDER BY next_followup_at ASC`
        )
        .all(uid, today);
      okAudit(token, 'list_followups_due', `${rows.length} à relancer`);
      return { content: [{ type: 'text', text: JSON.stringify({ count: rows.length, items: rows }, null, 2) }] };
    }
  );

  server.registerTool(
    'list_interviews',
    {
      title: 'Lister les entretiens',
      description: 'Retourne les entretiens planifiés et passés.',
      inputSchema: { upcoming_only: z.boolean().optional().default(false) },
    },
    async ({ upcoming_only }) => {
      const denied = checkScope(token, 'read:interviews', 'list_interviews');
      if (denied) return denied;
      const sql = upcoming_only
        ? `SELECT i.*, a.company, a.role FROM interviews i JOIN applications a ON a.id = i.application_id
           WHERE i.user_id = ? AND i.completed = 0 AND i.scheduled_at >= ? ORDER BY i.scheduled_at ASC`
        : `SELECT i.*, a.company, a.role FROM interviews i JOIN applications a ON a.id = i.application_id
           WHERE i.user_id = ? ORDER BY i.scheduled_at ASC`;
      const rows = upcoming_only ? db.prepare(sql).all(uid, nowIso()) : db.prepare(sql).all(uid);
      okAudit(token, 'list_interviews', `${rows.length} entretien(s)`);
      return { content: [{ type: 'text', text: JSON.stringify({ count: rows.length, items: rows }, null, 2) }] };
    }
  );

  server.registerTool(
    'schedule_interview',
    {
      title: 'Planifier un entretien',
      description: 'Ajoute un entretien daté à une candidature existante.',
      inputSchema: {
        application_id: z.string().min(1),
        title: z.string().min(1),
        interview_type: z.enum(['rh', 'technique', 'manager', 'test', 'autre']).default('rh'),
        scheduled_at: z.string().min(10),
        duration_min: z.number().int().min(10).max(480).default(45),
        location_or_link: z.string().optional().default(''),
        prep_notes: z.string().optional().default(''),
      },
    },
    async (args) => {
      const denied = checkScope(token, 'write:interviews', 'schedule_interview');
      if (denied) return denied;
      const app = db
        .prepare('SELECT id, company FROM applications WHERE id = ? AND user_id = ?')
        .get(args.application_id, uid) as { id: string; company: string } | undefined;
      if (!app) {
        return { isError: true, content: [{ type: 'text', text: 'Candidature introuvable.' }] };
      }
      const id = newId();
      db.prepare(
        `INSERT INTO interviews (id, user_id, application_id, title, interview_type, scheduled_at, duration_min, location_or_link, prep_notes, feedback, completed, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '', 0, ?)`
      ).run(
        id,
        uid,
        args.application_id,
        args.title,
        args.interview_type,
        args.scheduled_at,
        args.duration_min,
        args.location_or_link,
        args.prep_notes,
        nowIso()
      );
      addTimelineEvent(uid, app.id, 'interview', `Entretien planifié via MCP : ${args.title}`);
      okAudit(token, 'schedule_interview', `${app.company} — ${args.title}`);
      const created = db.prepare('SELECT * FROM interviews WHERE id = ?').get(id);
      return { content: [{ type: 'text', text: JSON.stringify(created, null, 2) }] };
    }
  );

  server.registerTool(
    'list_cvs',
    {
      title: 'Lister les CV',
      description: 'Liste les CV enregistrés dans la bibliothèque.',
      inputSchema: { category: z.enum(['alternance', 'stage', 'job_etudiant', 'cdi_cdd', 'general']).optional() },
    },
    async ({ category }) => {
      const denied = checkScope(token, 'read:cvs', 'list_cvs');
      if (denied) return denied;
      const rows = category
        ? db
            .prepare(
              'SELECT id, name, category, version, tags, file_name, notes, updated_at FROM cvs WHERE user_id = ? AND category = ? ORDER BY updated_at DESC'
            )
            .all(uid, category)
        : db
            .prepare(
              'SELECT id, name, category, version, tags, file_name, notes, updated_at FROM cvs WHERE user_id = ? ORDER BY updated_at DESC'
            )
            .all(uid);
      okAudit(token, 'list_cvs', `${rows.length} CV`);
      return { content: [{ type: 'text', text: JSON.stringify({ count: rows.length, items: rows }, null, 2) }] };
    }
  );

  server.registerTool(
    'get_cv',
    {
      title: 'Lire un CV',
      description: 'Retourne le contenu complet d’un CV par son identifiant.',
      inputSchema: { id: z.string().min(1) },
    },
    async ({ id }) => {
      const denied = checkScope(token, 'read:cvs', 'get_cv');
      if (denied) return denied;
      const row = db
        .prepare('SELECT * FROM cvs WHERE id = ? AND user_id = ?')
        .get(id, uid) as SavedCvRow | undefined;
      if (!row) return { isError: true, content: [{ type: 'text', text: 'CV introuvable.' }] };
      okAudit(token, 'get_cv', row.name);
      return { content: [{ type: 'text', text: JSON.stringify(row, null, 2) }] };
    }
  );

  server.registerTool(
    'save_cv',
    {
      title: 'Sauvegarder un CV',
      description: 'Ajoute un nouveau CV dans la bibliothèque.',
      inputSchema: {
        name: z.string().min(1),
        category: z.enum(['alternance', 'stage', 'job_etudiant', 'cdi_cdd', 'general']).default('general'),
        version: z.string().optional().default('v1'),
        tags: z.string().optional().default(''),
        content_text: z.string().min(10),
        notes: z.string().optional().default(''),
      },
    },
    async (args) => {
      const denied = checkScope(token, 'write:cvs', 'save_cv');
      if (denied) return denied;
      const id = newId();
      const now = nowIso();
      db.prepare(
        `INSERT INTO cvs (id, user_id, name, category, version, tags, file_name, content_text, notes, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?)`
      ).run(id, uid, args.name.trim(), args.category, args.version, args.tags, args.content_text, args.notes, now, now);
      okAudit(token, 'save_cv', args.name.trim());
      const created = db.prepare('SELECT id, name, category, version, created_at FROM cvs WHERE id = ?').get(id);
      return { content: [{ type: 'text', text: JSON.stringify(created, null, 2) }] };
    }
  );

  server.registerTool(
    'list_letters',
    {
      title: 'Lister les lettres de motivation',
      description: 'Liste les lettres de motivation enregistrées.',
      inputSchema: {},
    },
    async () => {
      const denied = checkScope(token, 'read:letters', 'list_letters');
      if (denied) return denied;
      const rows = db
        .prepare('SELECT id, name, category, notes, updated_at FROM cover_letters WHERE user_id = ? ORDER BY updated_at DESC')
        .all(uid);
      okAudit(token, 'list_letters', `${rows.length} lettre(s)`);
      return { content: [{ type: 'text', text: JSON.stringify({ count: rows.length, items: rows }, null, 2) }] };
    }
  );

  server.registerTool(
    'analyze_cv_ats',
    {
      title: 'Analyser un CV (ATS)',
      description: 'Calcule le score ATS d’un CV sauvegardé ou fourni face à une offre.',
      inputSchema: {
        cv_id: z.string().optional(),
        cv_text: z.string().optional(),
        offer_text: z.string().default(''),
        mode: z.enum(['standard', 'strict', 'recruiter', 'keywords']).default('standard'),
      },
    },
    async ({ cv_id, cv_text, offer_text, mode }) => {
      const denied = checkScope(token, 'run:ats', 'analyze_cv_ats');
      if (denied) return denied;

      let textToAnalyze = cv_text || '';
      if (!textToAnalyze && cv_id) {
        const cvRow = db
          .prepare('SELECT content_text FROM cvs WHERE id = ? AND user_id = ?')
          .get(cv_id, uid) as { content_text: string } | undefined;
        if (!cvRow) return { isError: true, content: [{ type: 'text', text: 'CV introuvable.' }] };
        textToAnalyze = cvRow.content_text;
      }
      if (!textToAnalyze.trim()) {
        return { isError: true, content: [{ type: 'text', text: 'Fournir cv_id ou cv_text.' }] };
      }

      const modeConfig = getFilterModes('cv')[mode as FilterModeId];
      const result = analyzeCv(textToAnalyze, offer_text, modeConfig, [], 'cv');
      okAudit(token, 'analyze_cv_ats', `Score ${result.globalScore}/100 (${mode})`);

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(
              {
                globalScore: result.globalScore,
                verdict: result.verdict,
                subscores: result.subscores,
                matchedKeywords: result.keywords.filter((k) => k.foundInCv).map((k) => k.term),
                missingKeywords: result.keywords.filter((k) => !k.foundInCv).map((k) => k.term),
                issues: result.issues.map((i) => ({
                  severity: i.severity,
                  title: i.title,
                  detail: i.detail,
                })),
              },
              null,
              2
            ),
          },
        ],
      };
    }
  );

  return server;
}

export async function handleMcpRequest(req: Request, res: Response): Promise<void> {
  const token = verifyMcpBearerToken(req.headers.authorization);
  if (!token) {
    res.setHeader('WWW-Authenticate', 'Bearer realm="candidature-hub-mcp"');
    res.status(401).json({
      jsonrpc: '2.0',
      error: { code: -32001, message: 'Token Bearer manquant, invalide ou révoqué.' },
      id: null,
    });
    return;
  }

  const server = buildMcpServer(token);
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });

  res.on('close', () => {
    transport.close().catch(() => {});
    server.close().catch(() => {});
  });

  try {
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erreur interne MCP';
    if (!res.headersSent) {
      res.status(500).json({ jsonrpc: '2.0', error: { code: -32603, message }, id: null });
    }
  }
}
