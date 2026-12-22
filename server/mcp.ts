import type { Request, Response } from 'express';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { z } from 'zod';
import { type AuthenticatedMcpToken, verifyMcpBearerToken } from './auth.js';
import {
  type ApplicationRow,
  db,
  getDashboardStats,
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

function buildMcpServer(token: AuthenticatedMcpToken): McpServer {
  const server = new McpServer({
    name: 'candidature-hub',
    version: '1.0.0',
  });

  server.registerTool(
    'get_dashboard_stats',
    {
      title: 'Statistiques du tableau de candidatures',
      description:
        'Retourne les compteurs globaux de candidatures par type (alternance, stage, job_etudiant), par statut (a_postuler, postule, entretien, positif, negatif, sans_reponse), le taux de réponse et le nombre de CV sauvegardés.',
      inputSchema: {},
    },
    async () => {
      const denied = checkScope(token, 'read:applications', 'get_dashboard_stats');
      if (denied) return denied;
      const stats = getDashboardStats();
      logMcpAudit({
        tokenId: token.id,
        tokenName: token.name,
        toolName: 'get_dashboard_stats',
        status: 'ok',
        summary: `${stats.total} candidatures`,
      });
      return { content: [{ type: 'text', text: JSON.stringify(stats, null, 2) }] };
    }
  );

  server.registerTool(
    'list_applications',
    {
      title: 'Lister les candidatures',
      description:
        'Liste les candidatures enregistrées (alternance, stage, job étudiant) avec filtres optionnels par catégorie, statut ou recherche texte.',
      inputSchema: {
        category: z.enum(['alternance', 'stage', 'job_etudiant']).optional(),
        status: z
          .enum(['a_postuler', 'postule', 'entretien', 'positif', 'negatif', 'sans_reponse'])
          .optional(),
        search: z.string().optional(),
      },
    },
    async ({ category, status, search }) => {
      const denied = checkScope(token, 'read:applications', 'list_applications');
      if (denied) return denied;

      const where: string[] = [];
      const params: string[] = [];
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
          `SELECT a.id, a.company, a.role, a.category, a.status, a.location, a.work_mode,
                  a.url, a.applied_at, a.response_at, a.cv_id, c.name AS cv_name,
                  a.ats_score, a.notes, a.updated_at
           FROM applications a
           LEFT JOIN cvs c ON c.id = a.cv_id
           ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
           ORDER BY COALESCE(a.applied_at, a.created_at) DESC`
        )
        .all(...params);

      logMcpAudit({
        tokenId: token.id,
        tokenName: token.name,
        toolName: 'list_applications',
        status: 'ok',
        summary: `${rows.length} résultat(s)`,
      });

      return { content: [{ type: 'text', text: JSON.stringify({ count: rows.length, items: rows }, null, 2) }] };
    }
  );

  server.registerTool(
    'create_application',
    {
      title: 'Ajouter une candidature',
      description: 'Ajoute une nouvelle candidature (alternance, stage ou job étudiant) au tableau.',
      inputSchema: {
        company: z.string().min(1),
        role: z.string().min(1),
        category: z.enum(['alternance', 'stage', 'job_etudiant']).default('alternance'),
        status: z
          .enum(['a_postuler', 'postule', 'entretien', 'positif', 'negatif', 'sans_reponse'])
          .default('postule'),
        location: z.string().optional().default(''),
        work_mode: z.string().optional().default(''),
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

      db.prepare(
        `INSERT INTO applications (
          id, company, role, category, status, location, work_mode, url,
          applied_at, response_at, cv_id, ats_score, offer_text, notes, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        args.company.trim(),
        args.role.trim(),
        args.category,
        args.status,
        args.location,
        args.work_mode,
        args.url,
        appliedAt,
        args.cv_id,
        args.ats_score,
        args.offer_text,
        args.notes,
        now,
        now
      );

      logMcpAudit({
        tokenId: token.id,
        tokenName: token.name,
        toolName: 'create_application',
        status: 'ok',
        summary: `${args.company} — ${args.role} (${args.category})`,
      });

      const created = db.prepare('SELECT * FROM applications WHERE id = ?').get(id);
      return { content: [{ type: 'text', text: JSON.stringify(created, null, 2) }] };
    }
  );

  server.registerTool(
    'update_application',
    {
      title: 'Mettre à jour une candidature',
      description:
        'Met à jour le statut (ex: positif, negatif, entretien), le score ATS, le CV lié ou les notes d’une candidature existante.',
      inputSchema: {
        id: z.string().min(1),
        status: z
          .enum(['a_postuler', 'postule', 'entretien', 'positif', 'negatif', 'sans_reponse'])
          .optional(),
        ats_score: z.number().int().min(0).max(100).nullable().optional(),
        cv_id: z.string().nullable().optional(),
        notes: z.string().optional(),
        response_at: z.string().nullable().optional(),
      },
    },
    async (args) => {
      const denied = checkScope(token, 'write:applications', 'update_application');
      if (denied) return denied;

      const existing = db
        .prepare('SELECT * FROM applications WHERE id = ?')
        .get(args.id) as ApplicationRow | undefined;
      if (!existing) {
        return { isError: true, content: [{ type: 'text', text: 'Candidature introuvable.' }] };
      }

      const now = nowIso();
      let responseAt = args.response_at !== undefined ? args.response_at : existing.response_at;
      if (args.status && ['entretien', 'positif', 'negatif'].includes(args.status) && !responseAt) {
        responseAt = now.slice(0, 10);
      }

      db.prepare(
        `UPDATE applications SET status = ?, ats_score = ?, cv_id = ?, notes = ?, response_at = ?, updated_at = ?
         WHERE id = ?`
      ).run(
        args.status ?? existing.status,
        args.ats_score !== undefined ? args.ats_score : existing.ats_score,
        args.cv_id !== undefined ? args.cv_id : existing.cv_id,
        args.notes !== undefined ? args.notes : existing.notes,
        responseAt,
        now,
        args.id
      );

      logMcpAudit({
        tokenId: token.id,
        tokenName: token.name,
        toolName: 'update_application',
        status: 'ok',
        summary: `${existing.company} -> ${args.status ?? existing.status}`,
      });

      const updated = db.prepare('SELECT * FROM applications WHERE id = ?').get(args.id);
      return { content: [{ type: 'text', text: JSON.stringify(updated, null, 2) }] };
    }
  );

  server.registerTool(
    'list_cvs',
    {
      title: 'Lister les CV sauvegardés',
      description: 'Liste les CV enregistrés dans la mémoire de l’application (sans le texte complet).',
      inputSchema: {
        category: z.enum(['alternance', 'stage', 'job_etudiant', 'general']).optional(),
      },
    },
    async ({ category }) => {
      const denied = checkScope(token, 'read:cvs', 'list_cvs');
      if (denied) return denied;

      const rows = category
        ? db
            .prepare(
              'SELECT id, name, category, file_name, notes, created_at, updated_at FROM cvs WHERE category = ? ORDER BY updated_at DESC'
            )
            .all(category)
        : db
            .prepare(
              'SELECT id, name, category, file_name, notes, created_at, updated_at FROM cvs ORDER BY updated_at DESC'
            )
            .all();

      logMcpAudit({
        tokenId: token.id,
        tokenName: token.name,
        toolName: 'list_cvs',
        status: 'ok',
        summary: `${rows.length} CV`,
      });

      return { content: [{ type: 'text', text: JSON.stringify({ count: rows.length, items: rows }, null, 2) }] };
    }
  );

  server.registerTool(
    'get_cv',
    {
      title: 'Lire un CV sauvegardé',
      description: 'Retourne le contenu texte complet d’un CV sauvegardé par son identifiant.',
      inputSchema: {
        id: z.string().min(1),
      },
    },
    async ({ id }) => {
      const denied = checkScope(token, 'read:cvs', 'get_cv');
      if (denied) return denied;

      const row = db.prepare('SELECT * FROM cvs WHERE id = ?').get(id) as SavedCvRow | undefined;
      if (!row) {
        return { isError: true, content: [{ type: 'text', text: 'CV introuvable.' }] };
      }

      logMcpAudit({
        tokenId: token.id,
        tokenName: token.name,
        toolName: 'get_cv',
        status: 'ok',
        summary: row.name,
      });

      return { content: [{ type: 'text', text: JSON.stringify(row, null, 2) }] };
    }
  );

  server.registerTool(
    'save_cv',
    {
      title: 'Sauvegarder un CV en mémoire',
      description: 'Enregistre un nouveau CV dans la mémoire de l’application.',
      inputSchema: {
        name: z.string().min(1),
        category: z.enum(['alternance', 'stage', 'job_etudiant', 'general']).default('general'),
        content_text: z.string().min(10),
        notes: z.string().optional().default(''),
      },
    },
    async ({ name, category, content_text, notes }) => {
      const denied = checkScope(token, 'write:cvs', 'save_cv');
      if (denied) return denied;

      const id = newId();
      const now = nowIso();
      db.prepare(
        `INSERT INTO cvs (id, name, category, file_name, content_text, notes, created_at, updated_at)
         VALUES (?, ?, ?, NULL, ?, ?, ?, ?)`
      ).run(id, name.trim(), category, content_text, notes, now, now);

      logMcpAudit({
        tokenId: token.id,
        tokenName: token.name,
        toolName: 'save_cv',
        status: 'ok',
        summary: name.trim(),
      });

      const created = db.prepare('SELECT id, name, category, notes, created_at FROM cvs WHERE id = ?').get(id);
      return { content: [{ type: 'text', text: JSON.stringify(created, null, 2) }] };
    }
  );

  server.registerTool(
    'analyze_cv_ats',
    {
      title: 'Analyser un CV avec le moteur ATS',
      description:
        'Analyse un CV (via cv_id sauvegardé ou cv_text direct) face à une offre d’emploi avec le moteur ATS intégré.',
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
        const cvRow = db.prepare('SELECT content_text FROM cvs WHERE id = ?').get(cv_id) as
          | { content_text: string }
          | undefined;
        if (!cvRow) {
          return { isError: true, content: [{ type: 'text', text: 'CV introuvable.' }] };
        }
        textToAnalyze = cvRow.content_text;
      }
      if (!textToAnalyze.trim()) {
        return {
          isError: true,
          content: [{ type: 'text', text: 'Fournir cv_id ou cv_text pour lancer l’analyse ATS.' }],
        };
      }

      const modeConfig = getFilterModes('cv')[mode as FilterModeId];
      const result = analyzeCv(textToAnalyze, offer_text, modeConfig, [], 'cv');

      logMcpAudit({
        tokenId: token.id,
        tokenName: token.name,
        toolName: 'analyze_cv_ats',
        status: 'ok',
        summary: `Score ${result.globalScore}/100 (${mode})`,
      });

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(
              {
                globalScore: result.globalScore,
                verdict: result.verdict,
                subscores: result.subscores,
                matchedKeywords: result.keywords.filter((k) => k.found).map((k) => k.term),
                missingKeywords: result.keywords.filter((k) => !k.found).map((k) => k.term),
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
      error: {
        code: -32001,
        message: 'Token Bearer manquant, invalide ou révoqué. Génère un token dans Accès IA & MCP.',
      },
      id: null,
    });
    return;
  }

  const server = buildMcpServer(token);
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
  });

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
      res.status(500).json({
        jsonrpc: '2.0',
        error: { code: -32603, message },
        id: null,
      });
    }
  }
}
