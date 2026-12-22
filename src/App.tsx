import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Calendar,
  FileText,
  Gauge,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Moon,
  Settings,
  Sun,
} from 'lucide-react';
import { api } from './api';
import type {
  AnalyticsData,
  Application,
  CoverLetter,
  Interview,
  SavedCv,
  UserProfile,
} from './types';
import { BrandLogo } from './components/BrandLogo';
import { AuthScreen } from './components/AuthScreen';
import { SetupWizard } from './components/SetupWizard';
import { DashboardView } from './components/DashboardView';

// Chargement paresseux des modules lourds (notamment pdfjs-dist / mammoth dans l'ATS)
const AgendaView = lazy(() =>
  import('./components/AgendaView').then((m) => ({ default: m.AgendaView }))
);
const DocumentsView = lazy(() =>
  import('./components/DocumentsView').then((m) => ({ default: m.DocumentsView }))
);
const AtsView = lazy(() =>
  import('./components/AtsView').then((m) => ({ default: m.AtsView }))
);
const StatsView = lazy(() =>
  import('./components/StatsView').then((m) => ({ default: m.StatsView }))
);
const McpAccessView = lazy(() =>
  import('./components/McpAccessView').then((m) => ({ default: m.McpAccessView }))
);
const SettingsView = lazy(() =>
  import('./components/SettingsView').then((m) => ({ default: m.SettingsView }))
);

type Tab = 'dashboard' | 'agenda' | 'documents' | 'ats' | 'stats' | 'mcp' | 'settings';

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem('ch_theme');
      if (saved === 'light' || saved === 'dark') return saved;
    }
    return 'light';
  });

  const [authState, setAuthState] = useState<{
    loading: boolean;
    authenticated: boolean;
    user: UserProfile | null;
    allowSignup: boolean;
    hasUsers: boolean;
    publicUrl: string;
    oauth: { google: boolean; github: boolean };
  }>({
    loading: true,
    authenticated: false,
    user: null,
    allowSignup: true,
    hasUsers: false,
    publicUrl: typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000',
    oauth: { google: false, github: false },
  });

  const [tab, setTab] = useState<Tab>(() => {
    if (typeof window !== 'undefined') {
      const t = new URLSearchParams(window.location.search).get('tab');
      if (t === 'settings') return 'settings';
    }
    return 'dashboard';
  });

  const [applications, setApplications] = useState<Application[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [interviews, setInterviews] = useState<Interview[]>([]);
  const [cvs, setCvs] = useState<SavedCv[]>([]);
  const [letters, setLetters] = useState<CoverLetter[]>([]);

  const [atsCvId, setAtsCvId] = useState<string | null>(null);
  const [atsAppId, setAtsAppId] = useState<string | null>(null);

  const authError =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('auth_error')
      : null;

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      window.localStorage.setItem('ch_theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const refreshData = useCallback(async () => {
    const [appsRes, statsRes, ivRes, cvsRes, lettersRes] = await Promise.all([
      api.applications.list(),
      api.applications.analytics(),
      api.interviews.list(),
      api.cvs.list(),
      api.letters.list(),
    ]);
    setApplications(appsRes.items);
    setAnalytics(statsRes);
    setInterviews(ivRes.items);
    setCvs(cvsRes.items);
    setLetters(lettersRes.items);
  }, []);

  const checkAuth = useCallback(async () => {
    try {
      const status = await api.auth.status();
      setAuthState({
        loading: false,
        authenticated: status.authenticated,
        user: status.user,
        allowSignup: status.allowSignup,
        hasUsers: status.hasUsers,
        publicUrl: status.publicUrl,
        oauth: status.oauth,
      });
      if (status.authenticated) {
        await refreshData();
      }
    } catch {
      setAuthState((prev) => ({ ...prev, loading: false }));
    }
  }, [refreshData]);

  useEffect(() => {
    void checkAuth();
  }, [checkAuth]);

  const handleLogout = async () => {
    await api.auth.logout();
    setAuthState((prev) => ({ ...prev, authenticated: false, user: null }));
  };

  if (authState.loading) {
    return (
      <div className="auth-shell">
        <div className="text-muted">Chargement...</div>
      </div>
    );
  }

  if (!authState.authenticated || !authState.user) {
    if (!authState.hasUsers) {
      return <SetupWizard onCompleted={() => void checkAuth()} />;
    }
    return (
      <AuthScreen
        allowSignup={authState.allowSignup}
        hasUsers={authState.hasUsers}
        oauth={authState.oauth}
        authError={authError}
        onSuccess={() => void checkAuth()}
      />
    );
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <button
          type="button"
          className="brand brand-btn"
          onClick={() => setTab('dashboard')}
          aria-label="Accueil"
          title="Candidature Hub"
        >
          <BrandLogo size={28} />
        </button>

        <nav className="step-tabs" aria-label="Navigation">
          <button
            type="button"
            className={`step-tab ${tab === 'dashboard' ? 'active' : ''}`}
            onClick={() => setTab('dashboard')}
          >
            <LayoutDashboard size={14} />
            Candidatures
            {analytics && <span className="step-badge">{analytics.total}</span>}
          </button>

          <button
            type="button"
            className={`step-tab ${tab === 'agenda' ? 'active' : ''}`}
            onClick={() => setTab('agenda')}
          >
            <Calendar size={14} />
            Agenda
            {analytics && analytics.followupsDue > 0 && (
              <span className="step-badge badge-warn">{analytics.followupsDue}</span>
            )}
          </button>

          <button
            type="button"
            className={`step-tab ${tab === 'documents' ? 'active' : ''}`}
            onClick={() => setTab('documents')}
          >
            <FileText size={14} />
            Documents
          </button>

          <button
            type="button"
            className={`step-tab ${tab === 'ats' ? 'active' : ''}`}
            onClick={() => setTab('ats')}
          >
            <Gauge size={14} />
            ATS
          </button>

          <button
            type="button"
            className={`step-tab ${tab === 'stats' ? 'active' : ''}`}
            onClick={() => setTab('stats')}
          >
            <BarChart3 size={14} />
            Stats
          </button>

          <button
            type="button"
            className={`step-tab ${tab === 'mcp' ? 'active' : ''}`}
            onClick={() => setTab('mcp')}
          >
            <KeyRound size={14} />
            MCP
          </button>
        </nav>

        <div className="topbar-actions">
          <button
            type="button"
            className={`btn btn-icon ${tab === 'settings' ? 'active' : ''}`}
            onClick={() => setTab('settings')}
            aria-label="Paramètres"
            title="Paramètres"
          >
            <Settings size={16} />
          </button>

          <button
            type="button"
            className="btn btn-icon"
            onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
            aria-label={theme === 'light' ? 'Mode sombre' : 'Mode clair'}
            title={theme === 'light' ? 'Mode sombre' : 'Mode clair'}
          >
            {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
          </button>

          <button
            type="button"
            className="btn btn-icon"
            onClick={() => void handleLogout()}
            aria-label="Déconnexion"
            title="Déconnexion"
          >
            <LogOut size={16} />
          </button>
        </div>
      </header>

      <main className="hub-main">
        {tab === 'dashboard' && (
          <DashboardView
            applications={applications}
            analytics={analytics}
            cvs={cvs}
            letters={letters}
            onRefresh={refreshData}
            onOpenInAts={(app) => {
              setAtsAppId(app.id);
              setAtsCvId(app.cv_id);
              setTab('ats');
            }}
          />
        )}

        <Suspense fallback={<div className="hub-container text-muted">Chargement...</div>}>
          {tab === 'agenda' && (
            <AgendaView
              applications={applications}
              interviews={interviews}
              user={authState.user}
              onRefresh={refreshData}
            />
          )}

          {tab === 'documents' && (
            <DocumentsView
              cvs={cvs}
              letters={letters}
              onRefresh={refreshData}
              onAnalyzeCv={(cv) => {
                setAtsCvId(cv.id);
                setTab('ats');
              }}
              onAnalyzeLetter={() => {
                setTab('ats');
              }}
            />
          )}

          {tab === 'ats' && (
            <AtsView
              cvs={cvs}
              applications={applications}
              initialCvId={atsCvId}
              initialApplicationId={atsAppId}
              onRefresh={refreshData}
            />
          )}

          {tab === 'stats' && <StatsView analytics={analytics} />}

          {tab === 'mcp' && <McpAccessView publicUrl={authState.publicUrl} />}

          {tab === 'settings' && (
            <SettingsView
              user={authState.user}
              oauth={authState.oauth}
              onUserUpdated={checkAuth}
            />
          )}
        </Suspense>
      </main>
    </div>
  );
}
