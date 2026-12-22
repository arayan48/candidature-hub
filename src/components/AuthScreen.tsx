import React, { useState } from 'react';
import { Lock, ShieldCheck } from 'lucide-react';
import { api } from '../api';
import { BrandLogo } from './BrandLogo';

interface AuthScreenProps {
  configured: boolean;
  onSuccess: () => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ configured, onSuccess }) => {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!configured && password !== confirm) {
      setError('Les deux mots de passe ne correspondent pas.');
      return;
    }
    setLoading(true);
    try {
      if (configured) {
        await api.auth.login(password);
      } else {
        await api.auth.setup(password);
      }
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur de connexion');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-shell">
      <div className="auth-card">
        <div className="auth-brand">
          <BrandLogo size={34} />
          <div>
            <h1>Candidature Hub</h1>
            <p className="auth-sub">
              {configured
                ? 'Connecte-toi pour accéder à ton espace candidatures, CV et MCP.'
                : 'Premier démarrage : définis ton mot de passe administrateur.'}
            </p>
          </div>
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          <label className="field-label">
            <span>Mot de passe</span>
            <input
              type="password"
              className="field-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={configured ? 'Ton mot de passe' : 'Minimum 6 caractères'}
              minLength={6}
              required
              autoFocus
            />
          </label>

          {!configured && (
            <label className="field-label">
              <span>Confirmer le mot de passe</span>
              <input
                type="password"
                className="field-input"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                placeholder="Répète le mot de passe"
                minLength={6}
                required
              />
            </label>
          )}

          {error && <div className="alert-error">{error}</div>}

          <button type="submit" className="btn-primary btn-full" disabled={loading}>
            {configured ? <Lock size={15} /> : <ShieldCheck size={15} />}
            {loading
              ? 'Vérification...'
              : configured
                ? 'Se connecter'
                : 'Créer mon accès'}
          </button>
        </form>
      </div>
    </div>
  );
};
