import React, { useEffect, useState } from 'react';
import {
  Database,
  Download,
  Link2,
  Monitor,
  ShieldCheck,
  Trash2,
  User,
} from 'lucide-react';
import { api } from '../api';
import type { SessionItem, UserProfile } from '../types';

interface SettingsViewProps {
  user: UserProfile;
  oauth: { google: boolean; github: boolean };
  onUserUpdated: () => Promise<void>;
}

type SettingsSection = 'profile' | 'security' | 'connections' | 'sessions' | 'data';

function formatParis(iso: string): string {
  return new Intl.DateTimeFormat('fr-FR', {
    timeZone: 'Europe/Paris',
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(iso));
}

export const SettingsView: React.FC<SettingsViewProps> = ({ user, oauth, onUserUpdated }) => {
  const [section, setSection] = useState<SettingsSection>('profile');

  // Profil
  const [name, setName] = useState(user.name);
  const [weeklyGoal, setWeeklyGoal] = useState(user.weekly_goal);
  const [followupDays, setFollowupDays] = useState(user.followup_days);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);

  // Mot de passe
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwdMsg, setPwdMsg] = useState<string | null>(null);
  const [pwdErr, setPwdErr] = useState<string | null>(null);

  // 2FA TOTP
  const [totpSetup, setTotpSetup] = useState<{ secret: string; qrDataUrl: string } | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [backupCodes, setBackupCodes] = useState<string[] | null>(null);
  const [disableCode, setDisableCode] = useState('');
  const [totpErr, setTotpErr] = useState<string | null>(null);

  // Sessions
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState('');

  const loadSessions = async () => {
    const res = await api.auth.sessions();
    setSessions(res.items);
    setCurrentSessionId(res.currentSessionId);
  };

  useEffect(() => {
    if (section === 'sessions') {
      void loadSessions();
    }
  }, [section]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.auth.updateProfile({
      name,
      weekly_goal: weeklyGoal,
      followup_days: followupDays,
    });
    await onUserUpdated();
    setProfileMsg('Enregistré.');
    window.setTimeout(() => setProfileMsg(null), 2500);
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdErr(null);
    setPwdMsg(null);
    try {
      await api.auth.changePassword({
        current_password: user.has_password ? currentPassword : undefined,
        new_password: newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      await onUserUpdated();
      setPwdMsg('Mot de passe mis à jour.');
    } catch (err) {
      setPwdErr(err instanceof Error ? err.message : 'Erreur');
    }
  };

  const handleStart2fa = async () => {
    setTotpErr(null);
    setBackupCodes(null);
    const res = await api.auth.setup2fa();
    setTotpSetup({ secret: res.secret, qrDataUrl: res.qrDataUrl });
    setTotpCode('');
  };

  const handleEnable2fa = async (e: React.FormEvent) => {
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
  };

  const handleDisable2fa = async (e: React.FormEvent) => {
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
  };

  const linkedGoogle = user.oauth_providers.find((p) => p.provider === 'google');
  const linkedGithub = user.oauth_providers.find((p) => p.provider === 'github');

  const NAV: { id: SettingsSection; label: string; icon: React.ReactNode }[] = [
    { id: 'profile', label: 'Profil & objectifs', icon: <User size={15} /> },
    { id: 'security', label: 'Sécurité & 2FA', icon: <ShieldCheck size={15} /> },
    { id: 'connections', label: 'Connexions', icon: <Link2 size={15} /> },
    { id: 'sessions', label: 'Sessions actives', icon: <Monitor size={15} /> },
    { id: 'data', label: 'Données & Export', icon: <Database size={15} /> },
  ];

  return (
    <div className="hub-container">
      <div className="page-head">
        <h2 className="page-title">Paramètres</h2>
      </div>

      <div className="subpage-layout">
        <aside className="subpage-sidebar">
          <nav className="subpage-nav" aria-label="Catégories des paramètres">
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
          {section === 'profile' && (
            <section className="panel-card">
              <div className="panel-head">
                <h3>Profil & objectifs</h3>
              </div>
              <form className="modal-form form-narrow" onSubmit={handleSaveProfile}>
                <label className="field-label">
                  <span>Nom</span>
                  <input
                    className="field-input"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </label>
                <label className="field-label">
                  <span>Adresse e-mail</span>
                  <input className="field-input" value={user.email} disabled />
                </label>
                <div className="form-grid-2">
                  <label className="field-label">
                    <span>Objectif / semaine</span>
                    <input
                      type="number"
                      className="field-input"
                      value={weeklyGoal}
                      onChange={(e) => setWeeklyGoal(Number(e.target.value))}
                      min={1}
                      max={100}
                    />
                  </label>
                  <label className="field-label">
                    <span>Délai de relance (jours)</span>
                    <input
                      type="number"
                      className="field-input"
                      value={followupDays}
                      onChange={(e) => setFollowupDays(Number(e.target.value))}
                      min={1}
                      max={60}
                    />
                  </label>
                </div>
                {profileMsg && <div className="toast-inline">{profileMsg}</div>}
                <div>
                  <button type="submit" className="btn-primary">
                    Enregistrer
                  </button>
                </div>
              </form>
            </section>
          )}

          {section === 'security' && (
            <div className="subpage-stack">
              <section className="panel-card">
                <div className="panel-head">
                  <h3>{user.has_password ? 'Mot de passe' : 'Définir un mot de passe'}</h3>
                </div>
                <form className="modal-form form-narrow" onSubmit={handleChangePassword}>
                  {user.has_password && (
                    <label className="field-label">
                      <span>Mot de passe actuel</span>
                      <input
                        type="password"
                        className="field-input"
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        required
                      />
                    </label>
                  )}
                  <label className="field-label">
                    <span>Nouveau mot de passe</span>
                    <input
                      type="password"
                      className="field-input"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      minLength={8}
                      required
                    />
                  </label>
                  {pwdErr && <div className="alert-error">{pwdErr}</div>}
                  {pwdMsg && <div className="toast-inline">{pwdMsg}</div>}
                  <div>
                    <button type="submit" className="btn-primary">
                      Mettre à jour
                    </button>
                  </div>
                </form>
              </section>

              <section className="panel-card">
                <div className="panel-head-between">
                  <h3>Double authentification (2FA)</h3>
                  <span className={`status-pill ${user.totp_enabled ? 'status-positif' : 'status-a_postuler'}`}>
                    {user.totp_enabled ? 'Activée' : 'Désactivée'}
                  </span>
                </div>

                {!user.totp_enabled && !totpSetup && (
                  <div>
                    <button type="button" className="btn-primary" onClick={() => void handleStart2fa()}>
                      Configurer la 2FA (TOTP)
                    </button>
                  </div>
                )}

                {totpSetup && (
                  <form className="modal-form form-narrow" onSubmit={handleEnable2fa}>
                    <div className="qr-box">
                      <img src={totpSetup.qrDataUrl} alt="QR Code 2FA" width={180} height={180} />
                      <div className="qr-meta">
                        <span className="meta-k">Clé manuelle</span>
                        <code className="inline-code">{totpSetup.secret}</code>
                      </div>
                    </div>

                    <label className="field-label">
                      <span>Code à 6 chiffres</span>
                      <input
                        type="text"
                        className="field-input cell-mono"
                        value={totpCode}
                        onChange={(e) => setTotpCode(e.target.value)}
                        placeholder="000000"
                        required
                      />
                    </label>

                    {totpErr && <div className="alert-error">{totpErr}</div>}

                    <div className="row-actions">
                      <button type="submit" className="btn-primary">
                        Activer la 2FA
                      </button>
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => setTotpSetup(null)}
                      >
                        Annuler
                      </button>
                    </div>
                  </form>
                )}

                {backupCodes && (
                  <div className="secret-banner section-gap">
                    <div className="meta-k">Codes de secours (à conserver hors-ligne)</div>
                    <div className="backup-codes-grid">
                      {backupCodes.map((c) => (
                        <code key={c} className="inline-code">
                          {c}
                        </code>
                      ))}
                    </div>
                  </div>
                )}

                {user.totp_enabled && (
                  <form className="modal-form form-narrow section-gap" onSubmit={handleDisable2fa}>
                    <label className="field-label">
                      <span>Code 2FA actuel pour désactiver</span>
                      <input
                        type="text"
                        className="field-input cell-mono"
                        value={disableCode}
                        onChange={(e) => setDisableCode(e.target.value)}
                        placeholder="000000"
                        required
                      />
                    </label>
                    {totpErr && <div className="alert-error">{totpErr}</div>}
                    <div>
                      <button type="submit" className="btn-secondary">
                        Désactiver la 2FA
                      </button>
                    </div>
                  </form>
                )}
              </section>
            </div>
          )}

          {section === 'connections' && (
            <section className="panel-card">
              <div className="panel-head">
                <h3>Connexions externes</h3>
              </div>
              <div className="mini-list">
                <div className="mini-item">
                  <div>
                    <div className="cell-company">Google</div>
                    <div className="cell-sub">
                      {linkedGoogle
                        ? linkedGoogle.provider_email || 'Associé'
                        : oauth.google
                          ? 'Non associé'
                          : 'Non configuré (GOOGLE_CLIENT_ID)'}
                    </div>
                  </div>
                  {linkedGoogle ? (
                    <button
                      type="button"
                      className="btn-secondary btn-sm"
                      onClick={async () => {
                        await api.auth.unlinkOAuth('google');
                        await onUserUpdated();
                      }}
                    >
                      Dissocier
                    </button>
                  ) : (
                    oauth.google && (
                      <a href="/api/auth/oauth/google" className="btn-secondary btn-sm">
                        Associer
                      </a>
                    )
                  )}
                </div>

                <div className="mini-item">
                  <div>
                    <div className="cell-company">GitHub</div>
                    <div className="cell-sub">
                      {linkedGithub
                        ? linkedGithub.provider_email || 'Associé'
                        : oauth.github
                          ? 'Non associé'
                          : 'Non configuré (GITHUB_CLIENT_ID)'}
                    </div>
                  </div>
                  {linkedGithub ? (
                    <button
                      type="button"
                      className="btn-secondary btn-sm"
                      onClick={async () => {
                        await api.auth.unlinkOAuth('github');
                        await onUserUpdated();
                      }}
                    >
                      Dissocier
                    </button>
                  ) : (
                    oauth.github && (
                      <a href="/api/auth/oauth/github" className="btn-secondary btn-sm">
                        Associer
                      </a>
                    )
                  )}
                </div>
              </div>
            </section>
          )}

          {section === 'sessions' && (
            <section className="table-card">
              <div className="card-section-head">
                <h3>Sessions actives ({sessions.length})</h3>
              </div>
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Appareil</th>
                      <th>IP</th>
                      <th>Dernière activité</th>
                      <th className="col-actions">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sessions.map((s) => (
                      <tr key={s.id}>
                        <td>
                          <span className="cell-sub">{s.user_agent.slice(0, 64) || 'Navigateur'}</span>
                          {s.id === currentSessionId && (
                            <span className="status-pill status-positif" style={{ marginLeft: 8 }}>
                              Actuelle
                            </span>
                          )}
                        </td>
                        <td className="cell-mono">{s.ip_address || '—'}</td>
                        <td className="cell-mono">{formatParis(s.last_seen_at)}</td>
                        <td className="col-actions">
                          {s.id !== currentSessionId && (
                            <button
                              type="button"
                              className="icon-btn icon-btn-danger"
                              title="Déconnecter"
                              onClick={async () => {
                                await api.auth.revokeSession(s.id);
                                await loadSessions();
                              }}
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
            </section>
          )}

          {section === 'data' && (
            <section className="panel-card">
              <div className="panel-head">
                <h3>Données & Export</h3>
              </div>
              <div className="mini-list">
                <div className="mini-item">
                  <div>
                    <div className="cell-company">Export candidatures (CSV)</div>
                    <div className="cell-sub">Compatible Excel, Numbers et LibreOffice</div>
                  </div>
                  <a href="/api/applications/export/csv" className="btn-secondary btn-sm">
                    <Download size={13} />
                    Télécharger CSV
                  </a>
                </div>
                <div className="mini-item">
                  <div>
                    <div className="cell-company">Sauvegarde complète (JSON)</div>
                    <div className="cell-sub">Candidatures, CV, lettres, entretiens et contacts</div>
                  </div>
                  <a href="/api/auth/export-json" className="btn-secondary btn-sm">
                    <Download size={13} />
                    Télécharger JSON
                  </a>
                </div>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
