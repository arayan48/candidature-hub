import React, { useEffect, useState } from 'react';
import { Link2, Lock, Monitor, Trash2, User } from 'lucide-react';
import { api } from '../api';
import type { SessionItem, UserProfile } from '../types';

interface SettingsViewProps {
  user: UserProfile;
  oauth: { google: boolean; github: boolean };
  onUserUpdated: () => Promise<void>;
}

function formatParis(iso: string): string {
  return new Intl.DateTimeFormat('fr-FR', {
    timeZone: 'Europe/Paris',
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(iso));
}

export const SettingsView: React.FC<SettingsViewProps> = ({ user, oauth, onUserUpdated }) => {
  const [name, setName] = useState(user.name);
  const [weeklyGoal, setWeeklyGoal] = useState(user.weekly_goal);
  const [followupDays, setFollowupDays] = useState(user.followup_days);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwdMsg, setPwdMsg] = useState<string | null>(null);
  const [pwdErr, setPwdErr] = useState<string | null>(null);

  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState('');

  const loadSessions = async () => {
    const res = await api.auth.sessions();
    setSessions(res.items);
    setCurrentSessionId(res.currentSessionId);
  };

  useEffect(() => {
    void loadSessions();
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.auth.updateProfile({
      name,
      weekly_goal: weeklyGoal,
      followup_days: followupDays,
    });
    await onUserUpdated();
    setProfileMsg('Modifications enregistrées.');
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

  const linkedGoogle = user.oauth_providers.find((p) => p.provider === 'google');
  const linkedGithub = user.oauth_providers.find((p) => p.provider === 'github');

  return (
    <div className="hub-container">
      <div className="page-head">
        <h2 className="page-title">Paramètres du compte</h2>
      </div>

      <div className="mcp-grid">
        <section className="panel-card">
          <div className="panel-head">
            <User size={16} />
            <h3>Profil & objectifs</h3>
          </div>
          <form className="modal-form" onSubmit={handleSaveProfile}>
            <label className="field-label">
              <span>Nom</span>
              <input className="field-input" value={name} onChange={(e) => setName(e.target.value)} required />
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
            <button type="submit" className="btn-primary">
              Enregistrer
            </button>
          </form>
        </section>

        <section className="panel-card">
          <div className="panel-head">
            <Lock size={16} />
            <h3>{user.has_password ? 'Changer le mot de passe' : 'Définir un mot de passe'}</h3>
          </div>
          <form className="modal-form" onSubmit={handleChangePassword}>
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
            <button type="submit" className="btn-primary">
              Mettre à jour
            </button>
          </form>
        </section>
      </div>

      <section className="panel-card section-gap">
        <div className="panel-head">
          <Link2 size={16} />
          <h3>Connexions externes (OAuth)</h3>
        </div>
        <div className="mini-list">
          <div className="mini-item">
            <div>
              <div className="cell-company">Google</div>
              <div className="cell-sub">
                {linkedGoogle
                  ? linkedGoogle.provider_email || 'Compte associé'
                  : oauth.google
                    ? 'Non associé'
                    : 'Non configuré sur ce serveur (GOOGLE_CLIENT_ID)'}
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
                  ? linkedGithub.provider_email || 'Compte associé'
                  : oauth.github
                    ? 'Non associé'
                    : 'Non configuré sur ce serveur (GITHUB_CLIENT_ID)'}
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

      <section className="table-card section-gap">
        <div className="card-section-head">
          <div className="panel-head-inline">
            <Monitor size={15} />
            <h3>Sessions actives ({sessions.length})</h3>
          </div>
        </div>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Appareil</th>
                <th>Adresse IP</th>
                <th>Dernière activité</th>
                <th className="col-actions">Actions</th>
              </tr>
            </thead>
            <tbody>
              {sessions.map((s) => (
                <tr key={s.id}>
                  <td>
                    <span className="cell-sub">{s.user_agent.slice(0, 72) || 'Navigateur'}</span>
                    {s.id === currentSessionId && (
                      <span className="status-pill status-positif" style={{ marginLeft: 8 }}>
                        Session actuelle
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
    </div>
  );
};
