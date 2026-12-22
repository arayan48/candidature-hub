import React, { useEffect, useState } from 'react';
import {
  Ban,
  Check,
  Copy,
  KeyRound,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { api } from '../api';
import {
  type McpAuditLog,
  type McpScope,
  type McpToken,
  SCOPE_META,
} from '../types';

interface McpAccessViewProps {
  publicUrl: string;
}

function formatParisDate(iso: string | null): string {
  if (!iso) return 'Jamais';
  return new Intl.DateTimeFormat('fr-FR', {
    timeZone: 'Europe/Paris',
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(iso));
}

export const McpAccessView: React.FC<McpAccessViewProps> = ({ publicUrl }) => {
  const [tokens, setTokens] = useState<McpToken[]>([]);
  const [audit, setAudit] = useState<McpAuditLog[]>([]);
  const [name, setName] = useState('');
  const [scopes, setScopes] = useState<McpScope[]>([
    'read:applications',
    'write:applications',
    'read:cvs',
    'run:ats',
  ]);
  const [expiresInDays, setExpiresInDays] = useState<string>('90');
  const [creating, setCreating] = useState(false);
  const [revealedSecret, setRevealedSecret] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    const [tRes, aRes] = await Promise.all([api.tokens.list(), api.tokens.audit()]);
    setTokens(tRes.items);
    setAudit(aRes.items);
  };

  useEffect(() => {
    void load();
  }, []);

  const toggleScope = (scope: McpScope) => {
    setScopes((prev) =>
      prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope]
    );
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (scopes.length === 0) {
      setError('Sélectionne au moins une permission.');
      return;
    }
    setCreating(true);
    try {
      const res = await api.tokens.create({
        name,
        scopes,
        expires_in_days: expiresInDays ? Number(expiresInDays) : null,
      });
      setRevealedSecret(res.secret);
      setName('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la création');
    } finally {
      setCreating(false);
    }
  };

  const handleRevoke = async (token: McpToken) => {
    if (!window.confirm(`Révoquer immédiatement l'accès du token "${token.name}" ?`)) return;
    await api.tokens.revoke(token.id);
    await load();
  };

  const handleDelete = async (token: McpToken) => {
    if (!window.confirm(`Supprimer définitivement le token "${token.name}" ?`)) return;
    await api.tokens.delete(token.id);
    await load();
  };

  const copyText = async (id: string, value: string) => {
    await navigator.clipboard.writeText(value);
    setCopiedKey(id);
    window.setTimeout(() => setCopiedKey(null), 2000);
  };

  const mcpEndpoint = `${publicUrl.replace(/\/$/, '')}/mcp`;
  const configSnippet = JSON.stringify(
    {
      mcpServers: {
        'candidature-hub': {
          url: mcpEndpoint,
          headers: {
            Authorization: `Bearer ${revealedSecret || 'ch_live_TON_TOKEN_ICI'}`,
          },
        },
      },
    },
    null,
    2
  );

  return (
    <div className="hub-container">
      <div className="page-head">
        <div>
          <h2 className="page-title">Accès IA & Serveur MCP</h2>
          <p className="page-subtitle">
            Endpoint distant <code className="inline-code">{mcpEndpoint}</code> protégé par tokens approuvés. Seules les IA munies d’un token actif peuvent lire ou modifier tes données.
          </p>
        </div>
        <button type="button" className="btn-secondary" onClick={() => void load()}>
          <RefreshCw size={14} />
          Actualiser
        </button>
      </div>

      <div className="mcp-grid">
        <section className="panel-card">
          <div className="panel-head">
            <KeyRound size={16} />
            <h3>Générer un token approuvé</h3>
          </div>

          <form className="modal-form" onSubmit={handleCreate}>
            <div className="form-grid-2">
              <label className="field-label">
                <span>Nom du client IA *</span>
                <input
                  type="text"
                  className="field-input"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex : Antigravity, Claude Desktop..."
                />
              </label>

              <label className="field-label">
                <span>Expiration</span>
                <select
                  className="field-select"
                  value={expiresInDays}
                  onChange={(e) => setExpiresInDays(e.target.value)}
                >
                  <option value="30">30 jours</option>
                  <option value="90">90 jours</option>
                  <option value="365">1 an</option>
                  <option value="">Sans expiration</option>
                </select>
              </label>
            </div>

            <div className="scopes-list">
              <span className="field-label-title">Permissions accordées</span>
              {SCOPE_META.map((s) => (
                <label key={s.id} className="scope-item">
                  <input
                    type="checkbox"
                    checked={scopes.includes(s.id)}
                    onChange={() => toggleScope(s.id)}
                  />
                  <div>
                    <div className="scope-name">{s.label}</div>
                    <div className="scope-desc">{s.desc}</div>
                  </div>
                </label>
              ))}
            </div>

            {error && <div className="alert-error">{error}</div>}

            <button type="submit" className="btn-primary" disabled={creating}>
              <Plus size={14} />
              {creating ? 'Création...' : 'Approuver et créer le token'}
            </button>
          </form>
        </section>

        <section className="panel-card">
          <div className="panel-head">
            <ShieldCheck size={16} />
            <h3>Configuration client MCP</h3>
          </div>

          {revealedSecret && (
            <div className="secret-banner">
              <div className="secret-banner-title">
                Token généré (affiché une seule fois, copie-le maintenant)
              </div>
              <div className="secret-row">
                <code>{revealedSecret}</code>
                <button
                  type="button"
                  className="btn-secondary btn-sm"
                  onClick={() => void copyText('secret', revealedSecret)}
                >
                  {copiedKey === 'secret' ? <Check size={13} /> : <Copy size={13} />}
                  {copiedKey === 'secret' ? 'Copié' : 'Copier'}
                </button>
              </div>
            </div>
          )}

          <p className="panel-help">
            Ajoute ce bloc dans la configuration MCP de ton assistant pour le connecter à ton instance.
          </p>

          <div className="code-block-wrap">
            <pre className="code-block">{configSnippet}</pre>
            <button
              type="button"
              className="btn-secondary btn-sm copy-floating"
              onClick={() => void copyText('snippet', configSnippet)}
            >
              {copiedKey === 'snippet' ? <Check size={13} /> : <Copy size={13} />}
              {copiedKey === 'snippet' ? 'Copié' : 'Copier JSON'}
            </button>
          </div>
        </section>
      </div>

      <section className="table-card section-gap">
        <div className="card-section-head">
          <h3>Tokens d’accès ({tokens.length})</h3>
        </div>
        {tokens.length === 0 ? (
          <div className="empty-state-sm">Aucun token généré.</div>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Nom</th>
                  <th>Préfixe</th>
                  <th>Permissions</th>
                  <th>Dernière utilisation</th>
                  <th>État</th>
                  <th className="col-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                {tokens.map((t) => {
                  const isRevoked = Boolean(t.revoked_at);
                  const isExpired =
                    Boolean(t.expires_at) && new Date(t.expires_at!).getTime() <= Date.now();
                  return (
                    <tr key={t.id}>
                      <td className="cell-company">{t.name}</td>
                      <td className="cell-mono">{t.token_prefix}…</td>
                      <td>
                        <div className="scope-chips">
                          {t.scopes.map((s) => (
                            <span key={s} className="scope-chip">
                              {s}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="cell-mono">{formatParisDate(t.last_used_at)}</td>
                      <td>
                        {isRevoked ? (
                          <span className="status-pill status-negatif">Révoqué</span>
                        ) : isExpired ? (
                          <span className="status-pill status-sans_reponse">Expiré</span>
                        ) : (
                          <span className="status-pill status-positif">Actif</span>
                        )}
                      </td>
                      <td className="col-actions">
                        <div className="row-actions">
                          {!isRevoked && (
                            <button
                              type="button"
                              className="icon-btn"
                              title="Révoquer"
                              onClick={() => handleRevoke(t)}
                            >
                              <Ban size={14} />
                            </button>
                          )}
                          <button
                            type="button"
                            className="icon-btn icon-btn-danger"
                            title="Supprimer"
                            onClick={() => handleDelete(t)}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="table-card section-gap">
        <div className="card-section-head">
          <h3>Journal des appels IA</h3>
        </div>
        {audit.length === 0 ? (
          <div className="empty-state-sm">Aucun appel MCP enregistré pour le moment.</div>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date (Paris)</th>
                  <th>Token</th>
                  <th>Outil MCP</th>
                  <th>Résultat</th>
                  <th>Détail</th>
                </tr>
              </thead>
              <tbody>
                {audit.map((log) => (
                  <tr key={log.id}>
                    <td className="cell-mono">{formatParisDate(log.created_at)}</td>
                    <td>{log.token_name}</td>
                    <td className="cell-mono">{log.tool_name}</td>
                    <td>
                      <span
                        className={`status-pill ${
                          log.status === 'ok' ? 'status-positif' : 'status-negatif'
                        }`}
                      >
                        {log.status === 'ok' ? 'Autorisé' : 'Refusé'}
                      </span>
                    </td>
                    <td className="cell-sub">{log.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
