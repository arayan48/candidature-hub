import React, { useEffect, useState } from 'react';
import {
  Activity,
  Ban,
  Check,
  Code2,
  Copy,
  KeyRound,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { api } from '../api';
import {
  type McpAuditLog,
  type McpScope,
  type McpToken,
  SCOPE_LABELS,
} from '../types';

interface McpAccessViewProps {
  publicUrl: string;
}

type McpSection = 'tokens' | 'create' | 'config' | 'audit';

function formatParisDate(iso: string | null): string {
  if (!iso) return 'Jamais';
  return new Intl.DateTimeFormat('fr-FR', {
    timeZone: 'Europe/Paris',
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(iso));
}

export const McpAccessView: React.FC<McpAccessViewProps> = ({ publicUrl }) => {
  const [section, setSection] = useState<McpSection>('tokens');
  const [tokens, setTokens] = useState<McpToken[]>([]);
  const [audit, setAudit] = useState<McpAuditLog[]>([]);
  const [name, setName] = useState('');
  const [scopes, setScopes] = useState<McpScope[]>([
    'read:applications',
    'write:applications',
    'read:cvs',
    'read:interviews',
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
      setError('Sélectionner au moins une permission.');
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
      setSection('config');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur de création');
    } finally {
      setCreating(false);
    }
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
            Authorization: `Bearer ${revealedSecret || 'ch_live_...'}`,
          },
        },
      },
    },
    null,
    2
  );

  const NAV: { id: McpSection; label: string; icon: React.ReactNode }[] = [
    { id: 'tokens', label: `Clés actives (${tokens.length})`, icon: <KeyRound size={15} /> },
    { id: 'create', label: 'Nouvelle clé', icon: <Plus size={15} /> },
    { id: 'config', label: 'Configuration', icon: <Code2 size={15} /> },
    { id: 'audit', label: 'Journal d’accès', icon: <Activity size={15} /> },
  ];

  return (
    <div className="hub-container">
      <div className="page-head">
        <div className="toolbar-left">
          <h2 className="page-title">Clés MCP</h2>
          <code className="inline-code">{mcpEndpoint}</code>
        </div>
        <button type="button" className="btn-secondary" onClick={() => void load()}>
          <RefreshCw size={14} />
          Actualiser
        </button>
      </div>

      <div className="subpage-layout">
        <aside className="subpage-sidebar">
          <nav className="subpage-nav" aria-label="Sections MCP">
            {NAV.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`subpage-nav-item ${section === item.id ? 'active' : ''}`}
                onClick={() => setSection(item.id)}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </nav>
        </aside>

        <div className="subpage-content">
          {section === 'tokens' && (
            <section className="table-card">
              <div className="card-section-head panel-head-between" style={{ marginBottom: 0 }}>
                <h3>Tokens ({tokens.length})</h3>
                <button
                  type="button"
                  className="btn-primary btn-sm"
                  onClick={() => setSection('create')}
                >
                  <Plus size={13} />
                  Nouveau token
                </button>
              </div>
              {tokens.length === 0 ? (
                <div className="empty-state-sm">Aucun token.</div>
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
                                    onClick={async () => {
                                      await api.tokens.revoke(t.id);
                                      await load();
                                    }}
                                  >
                                    <Ban size={14} />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  className="icon-btn icon-btn-danger"
                                  title="Supprimer"
                                  onClick={async () => {
                                    await api.tokens.delete(t.id);
                                    await load();
                                  }}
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
          )}

          {section === 'create' && (
            <section className="panel-card">
              <div className="panel-head">
                <h3>Nouvelle clé MCP</h3>
              </div>
              <form className="modal-form form-narrow" onSubmit={handleCreate}>
                <div className="form-grid-2">
                  <label className="field-label">
                    <span>Nom *</span>
                    <input
                      className="field-input"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Client MCP"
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
                      <option value="">Illimitée</option>
                    </select>
                  </label>
                </div>

                <div className="scopes-grid">
                  {SCOPE_LABELS.map((s) => (
                    <label key={s.id} className="scope-check">
                      <input
                        type="checkbox"
                        checked={scopes.includes(s.id)}
                        onChange={() => toggleScope(s.id)}
                      />
                      <span>{s.label}</span>
                    </label>
                  ))}
                </div>

                {error && <div className="alert-error">{error}</div>}
                <div>
                  <button type="submit" className="btn-primary" disabled={creating}>
                    <Plus size={14} />
                    Générer le token
                  </button>
                </div>
              </form>
            </section>
          )}

          {section === 'config' && (
            <section className="panel-card">
              <div className="panel-head">
                <h3>Configuration client</h3>
              </div>

              {revealedSecret && (
                <div className="secret-banner">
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

              <div className="code-block-wrap">
                <pre className="code-block">{configSnippet}</pre>
                <button
                  type="button"
                  className="btn-secondary btn-sm copy-floating"
                  onClick={() => void copyText('snippet', configSnippet)}
                >
                  {copiedKey === 'snippet' ? <Check size={13} /> : <Copy size={13} />}
                  {copiedKey === 'snippet' ? 'Copié' : 'Copier'}
                </button>
              </div>
            </section>
          )}

          {section === 'audit' && (
            <section className="table-card">
              <div className="card-section-head">
                <h3>Journal d’accès</h3>
              </div>
              {audit.length === 0 ? (
                <div className="empty-state-sm">Aucun appel enregistré.</div>
              ) : (
                <div className="table-scroll">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Token</th>
                        <th>Outil</th>
                        <th>Statut</th>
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
                              {log.status === 'ok' ? 'OK' : 'Refusé'}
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
          )}
        </div>
      </div>
    </div>
  );
};
