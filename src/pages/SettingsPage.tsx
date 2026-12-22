import React, { useEffect, useState } from 'react';
import { Database, Download, Link2, Monitor, Shield, ShieldCheck, Trash2, User } from 'lucide-react';
import { api } from '../api';
import { formatParisDate, type SessionItem, type UserProfile } from '../types';
import { Button, Field, inputClass, PageHeader } from '../components/ui';

interface SettingsPageProps {
  user: UserProfile;
  oauth: { google: boolean; github: boolean };
  onUserUpdated: () => Promise<void>;
}

type Section = 'profile' | 'security' | 'connections' | 'sessions' | 'data' | 'admin';

export const SettingsPage: React.FC<SettingsPageProps> = ({ user, oauth, onUserUpdated }) => {
  const [section, setSection] = useState<Section>('profile');

  const [name, setName] = useState(user.name);
  const [weeklyGoal, setWeeklyGoal] = useState(user.weekly_goal);
  const [followupDays, setFollowupDays] = useState(user.followup_days);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);

  const [curPwd, setCurPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [pwdMsg, setPwdMsg] = useState<string | null>(null);
  const [pwdErr, setPwdErr] = useState<string | null>(null);

  const [totpSetup, setTotpSetup] = useState<{ secret: string; qrDataUrl: string } | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [backupCodes, setBackupCodes] = useState<string[] | null>(null);
  const [disableCode, setDisableCode] = useState('');
  const [totpErr, setTotpErr] = useState<string | null>(null);

  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [curSessionId, setCurSessionId] = useState('');

  const [adminData, setAdminData] = useState<Awaited<ReturnType<typeof api.admin.overview>> | null>(
    null
  );

  const loadSessions = async () => {
    const res = await api.auth.sessions();
    setSessions(res.items);
    setCurSessionId(res.currentSessionId);
  };

  const loadAdmin = async () => {
    setAdminData(await api.admin.overview());
  };

  useEffect(() => {
    if (section === 'sessions') void loadSessions();
    if (section === 'admin' && user.role === 'admin') void loadAdmin();
  }, [section, user.role]);

  const linkedGoogle = user.oauth_providers.find((p) => p.provider === 'google');
  const linkedGithub = user.oauth_providers.find((p) => p.provider === 'github');

  const nav: { id: Section; label: string; icon: React.ReactNode }[] = [
    { id: 'profile', label: 'Profil & objectifs', icon: <User size={14} /> },
    { id: 'security', label: 'Sécurité & 2FA', icon: <ShieldCheck size={14} /> },
    { id: 'connections', label: 'Connexions', icon: <Link2 size={14} /> },
    { id: 'sessions', label: 'Sessions actives', icon: <Monitor size={14} /> },
    { id: 'data', label: 'Données & Export', icon: <Database size={14} /> },
    ...(user.role === 'admin'
      ? [{ id: 'admin' as Section, label: 'Administration', icon: <Shield size={14} /> }]
      : []),
  ];

  return (
    <div className="flex flex-col min-h-full">
      <PageHeader title="Paramètres" />

      <div className="flex-1 flex flex-col lg:flex-row">
        <aside className="w-full lg:w-52 shrink-0 border-b lg:border-b-0 lg:border-r border-zinc-200 p-3 dark:border-zinc-800">
          <nav className="flex lg:flex-col gap-1 overflow-x-auto">
            {nav.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`flex items-center gap-2 rounded-md px-2.5 py-2 text-[13px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  section === item.id
                    ? 'bg-zinc-100 text-zinc-950 dark:bg-zinc-800 dark:text-zinc-50'
                    : 'text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-100'
                }`}
              >
                {item.icon}
                {item.label}
              </button>
            ))}
          </nav>
        </aside>

        <div className="flex-1 p-6 max-w-2xl">
          {section === 'profile' && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await api.auth.updateProfile({ name, weekly_goal: weeklyGoal, followup_days: followupDays });
                await onUserUpdated();
                setProfileMsg('Enregistré.');
                window.setTimeout(() => setProfileMsg(null), 2500);
              }}
              className="space-y-4"
            >
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Profil & objectifs</h2>
              <Field label="Nom">
                <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} required />
              </Field>
              <Field label="Adresse e-mail">
                <input className={inputClass} value={user.email} disabled />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Objectif / semaine">
                  <input type="number" className={inputClass} value={weeklyGoal} onChange={(e) => setWeeklyGoal(Number(e.target.value))} min={1} max={100} />
                </Field>
                <Field label="Délai relance (jours)">
                  <input type="number" className={inputClass} value={followupDays} onChange={(e) => setFollowupDays(Number(e.target.value))} min={1} max={60} />
                </Field>
              </div>
              {profileMsg && (
                <div className="rounded-md bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                  {profileMsg}
                </div>
              )}
              <Button type="submit" variant="primary">Enregistrer</Button>
            </form>
          )}

          {section === 'security' && (
            <div className="space-y-8">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setPwdErr(null);
                  setPwdMsg(null);
                  try {
                    await api.auth.changePassword({
                      current_password: user.has_password ? curPwd : undefined,
                      new_password: newPwd,
                    });
                    setCurPwd('');
                    setNewPwd('');
                    await onUserUpdated();
                    setPwdMsg('Mot de passe mis à jour.');
                  } catch (err) {
                    setPwdErr(err instanceof Error ? err.message : 'Erreur');
                  }
                }}
                className="space-y-3.5"
              >
                <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  {user.has_password ? 'Mot de passe' : 'Définir un mot de passe'}
                </h2>
                {user.has_password && (
                  <Field label="Mot de passe actuel">
                    <input type="password" className={inputClass} value={curPwd} onChange={(e) => setCurPwd(e.target.value)} required />
                  </Field>
                )}
                <Field label="Nouveau mot de passe">
                  <input type="password" className={inputClass} value={newPwd} onChange={(e) => setNewPwd(e.target.value)} minLength={8} required />
                </Field>
                {pwdErr && (
                  <div className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-500/15 dark:text-red-300">
                    {pwdErr}
                  </div>
                )}
                {pwdMsg && (
                  <div className="rounded-md bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                    {pwdMsg}
                  </div>
                )}
                <Button type="submit" variant="primary">Mettre à jour</Button>
              </form>

              <div className="border-t border-zinc-200 pt-6 space-y-4 dark:border-zinc-800">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    Double authentification (2FA)
                  </h2>
                  <span
                    className={`rounded px-2 py-0.5 text-xs font-medium ${
                      user.totp_enabled
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                        : 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400'
                    }`}
                  >
                    {user.totp_enabled ? 'Activée' : 'Désactivée'}
                  </span>
                </div>

                {!user.totp_enabled && !totpSetup && (
                  <Button
                    variant="primary"
                    onClick={async () => {
                      setTotpErr(null);
                      setBackupCodes(null);
                      const res = await api.auth.setup2fa();
                      setTotpSetup({ secret: res.secret, qrDataUrl: res.qrDataUrl });
                      setTotpCode('');
                    }}
                  >
                    Configurer la 2FA (TOTP)
                  </Button>
                )}

                {totpSetup && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setTotpErr(null);
                      try {
                        const res = await api.auth.enable2fa(totpCode);
                        setBackupCodes(res.backupCodes);
                        setTotpSetup(null);
                        setTotpCode('');
                        await onUserUpdated();
                      } catch (err) {
                        setTotpErr(err instanceof Error ? err.message : 'Code invalide');
                      }
                    }}
                    className="space-y-4"
                  >
                    <div className="flex flex-wrap items-center gap-4 rounded-lg border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-900">
                      <img src={totpSetup.qrDataUrl} alt="QR Code 2FA" width={168} height={168} className="rounded bg-white p-1.5" />
                      <div className="space-y-1">
                        <div className="text-xs text-zinc-500">Clé manuelle</div>
                        <code className="block rounded border border-zinc-200 bg-white px-2.5 py-1 text-xs dark:border-zinc-700 dark:bg-zinc-950">
                          {totpSetup.secret}
                        </code>
                      </div>
                    </div>

                    <Field label="Code à 6 chiffres">
                      <input className={`${inputClass} font-mono tracking-widest max-w-44`} value={totpCode} onChange={(e) => setTotpCode(e.target.value)} placeholder="000000" required />
                    </Field>
                    {totpErr && (
                      <div className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-500/15 dark:text-red-300">
                        {totpErr}
                      </div>
                    )}
                    <div className="flex gap-2">
                      <Button type="submit" variant="primary">Activer</Button>
                      <Button onClick={() => setTotpSetup(null)}>Annuler</Button>
                    </div>
                  </form>
                )}

                {backupCodes && (
                  <div className="rounded-lg border border-emerald-300 bg-emerald-50 p-4 dark:border-emerald-800 dark:bg-emerald-500/15">
                    <div className="text-xs font-semibold text-emerald-900 dark:text-emerald-200 mb-2">
                      Codes de secours
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {backupCodes.map((c) => (
                        <code key={c} className="rounded bg-white px-2 py-1 text-center text-xs dark:bg-zinc-950">
                          {c}
                        </code>
                      ))}
                    </div>
                  </div>
                )}

                {user.totp_enabled && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setTotpErr(null);
                      try {
                        await api.auth.disable2fa(disableCode);
                        setDisableCode('');
                        setBackupCodes(null);
                        await onUserUpdated();
                      } catch (err) {
                        setTotpErr(err instanceof Error ? err.message : 'Code invalide');
                      }
                    }}
                    className="space-y-3"
                  >
                    <Field label="Code 2FA actuel pour désactiver">
                      <input className={`${inputClass} font-mono max-w-44`} value={disableCode} onChange={(e) => setDisableCode(e.target.value)} placeholder="000000" required />
                    </Field>
                    {totpErr && (
                      <div className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-500/15 dark:text-red-300">
                        {totpErr}
                      </div>
                    )}
                    <Button type="submit">Désactiver la 2FA</Button>
                  </form>
                )}
              </div>
            </div>
          )}

          {section === 'connections' && (
            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Connexions externes</h2>
              <div className="divide-y divide-zinc-200 rounded-lg border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-950">
                {(
                  [
                    ['Google', 'google', linkedGoogle, oauth.google, 'GOOGLE_CLIENT_ID'],
                    ['GitHub', 'github', linkedGithub, oauth.github, 'GITHUB_CLIENT_ID'],
                  ] as const
                ).map(([label, key, linked, enabled, envName]) => (
                  <div key={key} className="flex items-center justify-between gap-4 px-4 py-3">
                    <div>
                      <div className="text-[13px] font-medium text-zinc-900 dark:text-zinc-100">{label}</div>
                      <div className="text-xs text-zinc-500">
                        {linked ? linked.provider_email || 'Associé' : enabled ? 'Non associé' : `Non configuré (${envName})`}
                      </div>
                    </div>
                    {linked ? (
                      <Button
                        size="sm"
                        onClick={async () => {
                          await api.auth.unlinkOAuth(key);
                          await onUserUpdated();
                        }}
                      >
                        Dissocier
                      </Button>
                    ) : (
                      enabled && (
                        <a
                          href={`/api/auth/oauth/${key}`}
                          className="inline-flex h-8 items-center rounded-md border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-800 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
                        >
                          Associer
                        </a>
                      )
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {section === 'sessions' && (
            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Sessions actives ({sessions.length})
              </h2>
              <div className="overflow-x-auto rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
                <table className="w-full border-collapse text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-zinc-200 bg-zinc-50 text-[11px] font-medium uppercase tracking-wider text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/60">
                      <th className="px-4 py-2.5">Appareil</th>
                      <th className="px-4 py-2.5">IP</th>
                      <th className="px-4 py-2.5">Activité</th>
                      <th className="px-4 py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                    {sessions.map((s) => (
                      <tr key={s.id}>
                        <td className="px-4 py-2.5 text-xs text-zinc-600 dark:text-zinc-300">
                          {s.user_agent.slice(0, 56) || 'Navigateur'}
                          {s.id === curSessionId && (
                            <span className="ml-2 rounded bg-emerald-50 px-1.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                              Actuelle
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-xs text-zinc-500">{s.ip_address || '—'}</td>
                        <td className="px-4 py-2.5 font-mono text-xs text-zinc-500">{formatParisDate(s.last_seen_at)}</td>
                        <td className="px-4 py-2.5 text-right">
                          {s.id !== curSessionId && (
                            <button
                              type="button"
                              onClick={async () => {
                                await api.auth.revokeSession(s.id);
                                await loadSessions();
                              }}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-zinc-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {section === 'data' && (
            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Données & Export</h2>
              <div className="divide-y divide-zinc-200 rounded-lg border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-950">
                <div className="flex items-center justify-between gap-4 px-4 py-3">
                  <div>
                    <div className="text-[13px] font-medium text-zinc-900 dark:text-zinc-100">
                      Candidatures (CSV)
                    </div>
                    <div className="text-xs text-zinc-500">Excel, Numbers, LibreOffice</div>
                  </div>
                  <a
                    href="/api/applications/export/csv"
                    className="inline-flex h-8 items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-800 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
                  >
                    <Download size={13} />
                    CSV
                  </a>
                </div>
                <div className="flex items-center justify-between gap-4 px-4 py-3">
                  <div>
                    <div className="text-[13px] font-medium text-zinc-900 dark:text-zinc-100">
                      Sauvegarde complète (JSON)
                    </div>
                    <div className="text-xs text-zinc-500">Candidatures, CV, lettres, entretiens, contacts</div>
                  </div>
                  <a
                    href="/api/auth/export-json"
                    className="inline-flex h-8 items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-800 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
                  >
                    <Download size={13} />
                    JSON
                  </a>
                </div>
              </div>
            </div>
          )}

          {section === 'admin' && user.role === 'admin' && (
            <div className="space-y-6">
              <div className="space-y-3">
                <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Instance</h2>
                {adminData && (
                  <>
                    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-lg border border-zinc-200 bg-zinc-50 px-4 py-3 text-xs dark:border-zinc-800 dark:bg-zinc-900/50">
                      <div>
                        <span className="text-zinc-500">Utilisateurs </span>
                        <span className="font-semibold tabular-nums">{adminData.totals.users}</span>
                      </div>
                      <div>
                        <span className="text-zinc-500">Candidatures </span>
                        <span className="font-semibold tabular-nums">{adminData.totals.applications}</span>
                      </div>
                      <div>
                        <span className="text-zinc-500">CV </span>
                        <span className="font-semibold tabular-nums">{adminData.totals.cvs}</span>
                      </div>
                      <div>
                        <span className="text-zinc-500">Tokens MCP actifs </span>
                        <span className="font-semibold tabular-nums">{adminData.totals.activeTokens}</span>
                      </div>
                      <div>
                        <span className="text-zinc-500">Base SQLite </span>
                        <span className="font-mono font-semibold tabular-nums">
                          {Math.max(1, Math.round(adminData.totals.dbSizeBytes / 1024))} Ko
                        </span>
                      </div>
                    </div>

                    <label className="flex items-center justify-between gap-4 rounded-lg border border-zinc-200 bg-white px-4 py-3 cursor-pointer dark:border-zinc-800 dark:bg-zinc-950">
                      <div>
                        <div className="text-[13px] font-medium text-zinc-900 dark:text-zinc-100">
                          Autoriser les nouvelles inscriptions
                        </div>
                        <div className="text-xs text-zinc-500">
                          Permet à d’autres personnes de créer un compte sur cette instance
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={adminData.allowSignup}
                        onChange={async (e) => {
                          await api.admin.updateSettings(e.target.checked);
                          await loadAdmin();
                        }}
                        className="accent-blue-600 h-4 w-4"
                      />
                    </label>
                  </>
                )}
              </div>

              {adminData && (
                <div className="space-y-3">
                  <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    Utilisateurs ({adminData.users.length})
                  </h2>
                  <div className="overflow-x-auto rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
                    <table className="w-full border-collapse text-left text-[13px]">
                      <thead>
                        <tr className="border-b border-zinc-200 bg-zinc-50 text-[11px] font-medium uppercase tracking-wider text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/60">
                          <th className="px-4 py-2.5">Compte</th>
                          <th className="px-4 py-2.5">Rôle</th>
                          <th className="px-4 py-2.5">2FA</th>
                          <th className="px-4 py-2.5">Offres</th>
                          <th className="px-4 py-2.5 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                        {adminData.users.map((u) => (
                          <tr key={u.id}>
                            <td className="px-4 py-2.5">
                              <div className="font-medium text-zinc-900 dark:text-zinc-100">{u.name}</div>
                              <div className="text-xs text-zinc-500">{u.email}</div>
                            </td>
                            <td className="px-4 py-2.5">
                              <span
                                className={`rounded px-2 py-0.5 text-xs font-medium ${
                                  u.role === 'admin'
                                    ? 'bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300'
                                    : 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400'
                                }`}
                              >
                                {u.role === 'admin' ? 'Admin' : 'Utilisateur'}
                              </span>
                            </td>
                            <td className="px-4 py-2.5 text-xs">
                              {u.totp_enabled ? 'Active' : '—'}
                            </td>
                            <td className="px-4 py-2.5 font-mono text-xs tabular-nums">
                              {u.applications_count}
                            </td>
                            <td className="px-4 py-2.5 text-right whitespace-nowrap">
                              {u.id !== user.id && (
                                <div className="inline-flex items-center gap-1.5">
                                  <Button
                                    size="sm"
                                    onClick={async () => {
                                      await api.admin.setUserRole(
                                        u.id,
                                        u.role === 'admin' ? 'user' : 'admin'
                                      );
                                      await loadAdmin();
                                    }}
                                  >
                                    {u.role === 'admin' ? 'Rétrograder' : 'Passer admin'}
                                  </Button>
                                  <button
                                    type="button"
                                    title="Supprimer le compte"
                                    onClick={async () => {
                                      if (!window.confirm(`Supprimer le compte ${u.email} et toutes ses données ?`))
                                        return;
                                      await api.admin.deleteUser(u.id);
                                      await loadAdmin();
                                    }}
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-md text-zinc-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/15 cursor-pointer"
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
