import React, { useState } from 'react';
import { api } from '../api';
import { BrandLogo, Button, Field, inputClass } from '../components/ui';

interface AuthPageProps {
  allowSignup: boolean;
  oauth: { google: boolean; github: boolean };
  authError?: string | null;
  onSuccess: () => void;
}

const GoogleIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.63v3h3.88c2.27-2.09 3.54-5.17 3.54-8.87Z" />
    <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3c-1.08.72-2.45 1.15-4.05 1.15-3.12 0-5.77-2.11-6.72-4.96H1.29v3.09A12 12 0 0 0 12 24Z" />
    <path fill="#FBBC05" d="M5.28 14.28A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.28V6.63H1.29A12 12 0 0 0 0 12c0 1.94.46 3.77 1.29 5.37l3.99-3.09Z" />
    <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.63l3.99 3.09c.95-2.85 3.6-4.97 6.72-4.97Z" />
  </svg>
);

const GitHubIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 .5A11.5 11.5 0 0 0 .5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56v-2c-3.2.7-3.88-1.54-3.88-1.54-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.71 1.26 3.37.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.41-2.69 5.39-5.26 5.67.41.36.78 1.07.78 2.15v3.19c0 .31.21.67.8.56A11.51 11.51 0 0 0 23.5 12 11.5 11.5 0 0 0 12 .5Z" />
  </svg>
);

export const AuthPage: React.FC<AuthPageProps> = ({
  allowSignup,
  oauth,
  authError,
  onSuccess,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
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
    <div className="min-h-screen flex items-center justify-center bg-zinc-50 p-6 dark:bg-zinc-950">
      <div className="w-full max-w-sm rounded-xl border border-zinc-200 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex justify-center mb-5">
          <BrandLogo size={36} />
        </div>

        {challengeToken ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            <h1 className="text-center text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Double authentification
            </h1>
            <Field label="Code à 6 chiffres ou code de secours">
              <input
                className={`${inputClass} font-mono tracking-widest`}
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value)}
                placeholder="000000"
                autoComplete="one-time-code"
                required
                autoFocus
              />
            </Field>
            {error && (
              <div className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-500/15 dark:text-red-300">
                {error}
              </div>
            )}
            <Button type="submit" variant="primary" className="w-full" disabled={loading}>
              {loading ? 'Vérification...' : 'Vérifier'}
            </Button>
            <Button
              className="w-full"
              onClick={() => {
                setChallengeToken(null);
                setError(null);
              }}
            >
              Retour
            </Button>
          </form>
        ) : (
          <div className="space-y-4">
            {allowSignup && (
              <div className="grid grid-cols-2 rounded-lg bg-zinc-100 p-0.5 dark:bg-zinc-800">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError(null);
                  }}
                  className={`rounded-md py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                    mode === 'login'
                      ? 'bg-white text-zinc-900 shadow-2xs dark:bg-zinc-900 dark:text-zinc-100'
                      : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
                  }`}
                >
                  Connexion
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setError(null);
                  }}
                  className={`rounded-md py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                    mode === 'register'
                      ? 'bg-white text-zinc-900 shadow-2xs dark:bg-zinc-900 dark:text-zinc-100'
                      : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
                  }`}
                >
                  Créer un compte
                </button>
              </div>
            )}

            {hasOAuth && (
              <>
                <div className="space-y-2">
                  {oauth.google && (
                    <a
                      href="/api/auth/oauth/google"
                      className="flex h-9 w-full items-center justify-center gap-2 rounded-md border border-zinc-200 bg-white text-[13px] font-medium text-zinc-800 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-800"
                    >
                      <GoogleIcon />
                      Continuer avec Google
                    </a>
                  )}
                  {oauth.github && (
                    <a
                      href="/api/auth/oauth/github"
                      className="flex h-9 w-full items-center justify-center gap-2 rounded-md border border-zinc-200 bg-white text-[13px] font-medium text-zinc-800 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-800"
                    >
                      <GitHubIcon />
                      Continuer avec GitHub
                    </a>
                  )}
                </div>
                <div className="relative flex items-center py-0.5">
                  <div className="flex-1 border-t border-zinc-200 dark:border-zinc-800" />
                  <span className="px-2.5 text-xs text-zinc-400">ou</span>
                  <div className="flex-1 border-t border-zinc-200 dark:border-zinc-800" />
                </div>
              </>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {mode === 'register' && (
                <Field label="Nom">
                  <input
                    className={inputClass}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    minLength={2}
                    autoComplete="name"
                  />
                </Field>
              )}
              <Field label="Adresse e-mail">
                <input
                  type="email"
                  className={inputClass}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                  autoFocus={mode === 'login'}
                />
              </Field>
              <Field label="Mot de passe">
                <input
                  type="password"
                  className={inputClass}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={mode === 'register' ? 8 : 1}
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                />
              </Field>

              {error && (
                <div className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-500/15 dark:text-red-300">
                  {error}
                </div>
              )}

              <Button type="submit" variant="primary" className="w-full" disabled={loading}>
                {loading
                  ? 'Chargement...'
                  : mode === 'register'
                    ? 'Créer mon compte'
                    : 'Se connecter'}
              </Button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
