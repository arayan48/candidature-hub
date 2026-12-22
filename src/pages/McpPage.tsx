import React, { useEffect, useState } from 'react';
import { Activity, Ban, Check, Code2, Copy, KeyRound, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { api } from '../api';
import {
  formatParisDate,
  type McpAuditLog,
  type McpScope,
  type McpToken,
  SCOPE_LABELS,
} from '../types';
import { Button, Field, inputClass, PageHeader, selectClass } from '../components/ui';

type Section = 'tokens' | 'create' | 'config' | 'audit';

export const McpPage: React.FC<{ publicUrl: string }> = ({ publicUrl }) => {
  const [section, setSection] = useState<Section>('tokens');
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
  const [expires, setExpires] = useState('90');
  const [creating, setCreating] = useState(false);
  const [secret, setSecret] = useState<string | null>(null);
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

  const toggleScope = (s: McpScope) =>
    setScopes((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]));

  const create = async (e: React.FormEvent) => {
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
        expires_in_days: expires ? Number(expires) : null,
      });
      setSecret(res.secret);
      setName('');
      await load();
      setSection('config');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur');
    } finally {
      setCreating(false);
    }
  };

  const copy = async (id: string, val: string) => {
    await navigator.clipboard.writeText(val);
    setCopiedKey(id);
    window.setTimeout(() => setCopiedKey(null), 2000);
  };

  const endpoint = `${publicUrl.replace(/\/$/, '')}/mcp`;
  const snippet = JSON.stringify(
    {
      mcpServers: {
        'candidature-hub': {
          url: endpoint,
          headers: { Authorization: `Bearer ${secret || 'ch_live_...'}` },
        },
      },
    },
    null,
    2
  );

  const nav: { id: Section; label: string; icon: React.ReactNode; count?: number }[] = [
    { id: 'tokens', label: 'Clés actives', icon: <KeyRound size={14} />, count: tokens.length },
    { id: 'create', label: 'Nouvelle clé', icon: <Plus size={14} /> },
    { id: 'config', label: 'Configuration', icon: <Code2 size={14} /> },
    { id: 'audit', label: 'Journal d’accès', icon: <Activity size={14} /> },
  ];

  return (
    <div className="flex flex-col min-h-full">
      <PageHeader
        title="Clés MCP"
        left={
          <code className="hidden sm:inline rounded border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-xs text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
            {endpoint}
          </code>
        }
        right={
          <Button size="sm" onClick={() => void load()}>
            <RefreshCw size={13} />
            Actualiser
          </Button>
        }
      />

      <div className="flex-1 flex flex-col lg:flex-row">
        <aside className="w-full lg:w-52 shrink-0 border-b lg:border-b-0 lg:border-r border-zinc-200 p-3 dark:border-zinc-800">
          <nav className="flex lg:flex-col gap-1 overflow-x-auto">
            {nav.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`flex items-center justify-between gap-2 rounded-md px-2.5 py-2 text-[13px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  section === item.id
                    ? 'bg-zinc-100 text-zinc-950 dark:bg-zinc-800 dark:text-zinc-50'
                    : 'text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-100'
                }`}
              >
                <span className="flex items-center gap-2">
                  {item.icon}
                  {item.label}
                </span>
                {item.count !== undefined && (
                  <span className="font-mono text-[11px] text-zinc-400">{item.count}</span>
                )}
              </button>
            ))}
          </nav>
        </aside>

        <div className="flex-1 p-6 max-w-4xl">
          {section === 'tokens' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  Tokens ({tokens.length})
                </h2>
                <Button size="sm" variant="primary" onClick={() => setSection('create')}>
                  <Plus size={13} />
                  Nouveau
                </Button>
              </div>
              <div className="overflow-x-auto rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
                {tokens.length === 0 ? (
                  <div className="p-4 text-xs text-zinc-500">Aucun token.</div>
                ) : (
                  <table className="w-full border-collapse text-left text-[13px]">
                    <thead>
                      <tr className="border-b border-zinc-200 bg-zinc-50 text-[11px] font-medium uppercase tracking-wider text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/60">
                        <th className="px-4 py-2.5">Nom</th>
                        <th className="px-4 py-2.5">Préfixe</th>
                        <th className="px-4 py-2.5">Permissions</th>
                        <th className="px-4 py-2.5">Dernière utilisation</th>
                        <th className="px-4 py-2.5">État</th>
                        <th className="px-4 py-2.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                      {tokens.map((t) => {
                        const revoked = Boolean(t.revoked_at);
                        const expired = Boolean(t.expires_at) && new Date(t.expires_at!).getTime() <= Date.now();
                        return (
                          <tr key={t.id}>
                            <td className="px-4 py-2.5 font-medium text-zinc-900 dark:text-zinc-100">{t.name}</td>
                            <td className="px-4 py-2.5 font-mono text-xs text-zinc-500">{t.token_prefix}…</td>
                            <td className="px-4 py-2.5">
                              <div className="flex flex-wrap gap-1">
                                {t.scopes.map((s) => (
                                  <span key={s} className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[11px] text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                                    {s}
                                  </span>
                                ))}
                              </div>
                            </td>
                            <td className="px-4 py-2.5 font-mono text-xs text-zinc-500">
                              {t.last_used_at ? formatParisDate(t.last_used_at) : 'Jamais'}
                            </td>
                            <td className="px-4 py-2.5">
                              {revoked ? (
                                <span className="rounded bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700 dark:bg-red-500/15 dark:text-red-300">Révoqué</span>
                              ) : expired ? (
                                <span className="rounded bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-500 dark:bg-zinc-800">Expiré</span>
                              ) : (
                                <span className="rounded bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">Actif</span>
                              )}
                            </td>
                            <td className="px-4 py-2.5 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1">
                                {!revoked && (
                                  <button
                                    type="button"
                                    title="Révoquer"
                                    onClick={async () => {
                                      await api.tokens.revoke(t.id);
                                      await load();
                                    }}
                                    className="inline-flex h-7 w-7 items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                                  >
                                    <Ban size={14} />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  title="Supprimer"
                                  onClick={async () => {
                                    await api.tokens.delete(t.id);
                                    await load();
                                  }}
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-md text-zinc-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/15 cursor-pointer"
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
                )}
              </div>
            </div>
          )}

          {section === 'create' && (
            <form onSubmit={create} className="max-w-lg space-y-4">
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Nouvelle clé MCP</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="Nom *">
                  <input className={inputClass} required value={name} onChange={(e) => setName(e.target.value)} placeholder="Client MCP" />
                </Field>
                <Field label="Expiration">
                  <select className={selectClass} value={expires} onChange={(e) => setExpires(e.target.value)}>
                    <option value="30">30 jours</option>
                    <option value="90">90 jours</option>
                    <option value="365">1 an</option>
                    <option value="">Illimitée</option>
                  </select>
                </Field>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {SCOPE_LABELS.map((s) => (
                  <label
                    key={s.id}
                    className="flex items-center gap-2 rounded-md border border-zinc-200 px-3 py-2 text-xs text-zinc-700 cursor-pointer hover:bg-zinc-50 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-900"
                  >
                    <input
                      type="checkbox"
                      checked={scopes.includes(s.id)}
                      onChange={() => toggleScope(s.id)}
                      className="accent-blue-600"
                    />
                    <span>{s.label}</span>
                  </label>
                ))}
              </div>

              {error && (
                <div className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-500/15 dark:text-red-300">
                  {error}
                </div>
              )}

              <Button type="submit" variant="primary" disabled={creating}>
                <Plus size={14} />
                Générer le token
              </Button>
            </form>
          )}

          {section === 'config' && (
            <div className="space-y-4 max-w-2xl">
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Configuration client</h2>
              {secret && (
                <div className="flex items-center justify-between gap-3 rounded-lg border border-emerald-300 bg-emerald-50 px-3.5 py-2.5 dark:border-emerald-800 dark:bg-emerald-500/15">
                  <code className="break-all text-xs text-emerald-900 dark:text-emerald-200">{secret}</code>
                  <Button size="sm" onClick={() => void copy('secret', secret)}>
                    {copiedKey === 'secret' ? <Check size={13} /> : <Copy size={13} />}
                    {copiedKey === 'secret' ? 'Copié' : 'Copier'}
                  </Button>
                </div>
              )}
              <div className="relative">
                <pre className="overflow-x-auto rounded-lg border border-zinc-200 bg-zinc-50 p-4 font-mono text-xs leading-relaxed text-zinc-800 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200">
                  {snippet}
                </pre>
                <div className="absolute right-2.5 top-2.5">
                  <Button size="sm" onClick={() => void copy('snippet', snippet)}>
                    {copiedKey === 'snippet' ? <Check size={13} /> : <Copy size={13} />}
                    {copiedKey === 'snippet' ? 'Copié' : 'Copier'}
                  </Button>
                </div>
              </div>
            </div>
          )}

          {section === 'audit' && (
            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Journal d’accès</h2>
              <div className="overflow-x-auto rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
                {audit.length === 0 ? (
                  <div className="p-4 text-xs text-zinc-500">Aucun appel enregistré.</div>
                ) : (
                  <table className="w-full border-collapse text-left text-[13px]">
                    <thead>
                      <tr className="border-b border-zinc-200 bg-zinc-50 text-[11px] font-medium uppercase tracking-wider text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/60">
                        <th className="px-4 py-2.5">Date</th>
                        <th className="px-4 py-2.5">Token</th>
                        <th className="px-4 py-2.5">Outil</th>
                        <th className="px-4 py-2.5">Statut</th>
                        <th className="px-4 py-2.5">Détail</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                      {audit.map((log) => (
                        <tr key={log.id}>
                          <td className="px-4 py-2.5 font-mono text-xs text-zinc-500">{formatParisDate(log.created_at)}</td>
                          <td className="px-4 py-2.5">{log.token_name}</td>
                          <td className="px-4 py-2.5 font-mono text-xs">{log.tool_name}</td>
                          <td className="px-4 py-2.5">
                            <span
                              className={`rounded px-2 py-0.5 text-xs font-medium ${
                                log.status === 'ok'
                                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                                  : 'bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-300'
                              }`}
                            >
                              {log.status === 'ok' ? 'OK' : 'Refusé'}
                            </span>
                          </td>
                          <td className="px-4 py-2.5 text-xs text-zinc-500">{log.summary}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
