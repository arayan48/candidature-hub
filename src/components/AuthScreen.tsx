import React, { useState } from 'react';
import { api } from '../api';
import { BrandLogo } from './BrandLogo';

interface AuthScreenProps {
  allowSignup: boolean;
  hasUsers: boolean;
  oauth: { google: boolean; github: boolean };
  authError?: string | null;
  onSuccess: () => void;
}

const GoogleIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.63v3h3.88c2.27-2.09 3.54-5.17 3.54-8.87Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3c-1.08.72-2.45 1.15-4.05 1.15-3.12 0-5.77-2.11-6.72-4.96H1.29v3.09A12 12 0 0 0 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.28A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.28V6.63H1.29A12 12 0 0 0 0 12c0 1.94.46 3.77 1.29 5.37l3.99-3.09Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.63l3.99 3.09c.95-2.85 3.6-4.97 6.72-4.97Z"
    />
  </svg>
);

const GitHubIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 .5A11.5 11.5 0 0 0 .5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56v-2c-3.2.7-3.88-1.54-3.88-1.54-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.71 1.26 3.37.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.41-2.69 5.39-5.26 5.67.41.36.78 1.07.78 2.15v3.19c0 .31.21.67.8.56A11.51 11.51 0 0 0 23.5 12 11.5 11.5 0 0 0 12 .5Z" />
  </svg>
);

export const AuthScreen: React.FC<AuthScreenProps> = ({
  allowSignup,
  hasUsers,
  oauth,
  authError,
  onSuccess,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>(!hasUsers && allowSignup ? 'register' : 'login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [challengeToken, setChallengeToken] = useState<string | null>(null);
  const [totpCode, setTotpCode] = useState('');

  const [error, setError] = useState<string | null>(authError || null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (challengeToken) {
        await api.auth.login2fa({ challengeToken, code: totpCode });
        onSuccess();
      } else if (mode === 'register') {
        await api.auth.register({ name, email, password });
        onSuccess();
      } else {
        const res = await api.auth.login({ email, password });
        if (res.requires2fa && res.challengeToken) {
          setChallengeToken(res.challengeToken);
          setTotpCode('');
        } else {
          onSuccess();
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur de connexion');
    } finally {
      setLoading(false);
    }
  };

  const hasOAuth = oauth.google || oauth.github;

  return (
    <div className="auth-shell">
      <div className="auth-card">
        <div className="auth-logo-center">
          <BrandLogo size={38} />
        </div>

        {challengeToken ? (
          <form className="auth-form" onSubmit={handleSubmit}>
            <h2 className="auth-heading">Double authentification</h2>
            <label className="field-label">
              <span>Code à 6 chiffres ou code de secours</span>
              <input
                type="text"
                className="field-input cell-mono"
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value)}
                placeholder="000000"
                autoComplete="one-time-code"
                required
                autoFocus
              />
            </label>
            {error && <div className="alert-error">{error}</div>}
            <button type="submit" className="btn-primary btn-full" disabled={loading}>
              {loading ? 'Vérification...' : 'Vérifier'}
            </button>
            <button
              type="button"
              className="btn-secondary btn-full"
              onClick={() => {
                setChallengeToken(null);
                setError(null);
              }}
            >
              Retour
            </button>
          </form>
        ) : (
          <>
            {allowSignup && (
              <div className="auth-tabs" role="tablist">
                <button
                  type="button"
                  className={`auth-tab ${mode === 'login' ? 'active' : ''}`}
                  onClick={() => {
                    setMode('login');
                    setError(null);
                  }}
                >
                  Connexion
                </button>
                <button
                  type="button"
                  className={`auth-tab ${mode === 'register' ? 'active' : ''}`}
                  onClick={() => {
                    setMode('register');
                    setError(null);
                  }}
                >
                  Créer un compte
                </button>
              </div>
            )}

            {hasOAuth && (
              <>
                <div className="oauth-stack">
                  {oauth.google && (
                    <a href="/api/auth/oauth/google" className="btn-secondary btn-full">
                      <GoogleIcon />
                      Continuer avec Google
                    </a>
                  )}
                  {oauth.github && (
                    <a href="/api/auth/oauth/github" className="btn-secondary btn-full">
                      <GitHubIcon />
                      Continuer avec GitHub
                    </a>
                  )}
                </div>
                <div className="auth-divider">
                  <span>ou</span>
                </div>
              </>
            )}

            <form className="auth-form" onSubmit={handleSubmit}>
              {mode === 'register' && (
                <label className="field-label">
                  <span>Nom</span>
                  <input
                    type="text"
                    className="field-input"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    minLength={2}
                    autoComplete="name"
                  />
                </label>
              )}

              <label className="field-label">
                <span>Adresse e-mail</span>
                <input
                  type="email"
                  className="field-input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                  autoFocus={mode === 'login'}
                />
              </label>

              <label className="field-label">
                <span>Mot de passe</span>
                <input
                  type="password"
                  className="field-input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={mode === 'register' ? 8 : 1}
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                />
              </label>

              {error && <div className="alert-error">{error}</div>}

              <button type="submit" className="btn-primary btn-full" disabled={loading}>
                {loading
                  ? 'Chargement...'
                  : mode === 'register'
                    ? 'Créer mon compte'
                    : 'Se connecter'}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
};
