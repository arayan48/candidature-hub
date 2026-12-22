import { useCallback, useEffect, useState } from 'react';
import {
  FileText,
  Gauge,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Moon,
  Sun,
} from 'lucide-react';
import { api } from './api';
import type { Application, DashboardStats, SavedCv } from './types';
import { BrandLogo } from './components/BrandLogo';
import { AuthScreen } from './components/AuthScreen';
import { DashboardView } from './components/DashboardView';
import { CvLibraryView } from './components/CvLibraryView';
import { AtsView } from './components/AtsView';
import { McpAccessView } from './components/McpAccessView';

type Tab = 'dashboard' | 'cvs' | 'ats' | 'mcp';

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
    return 'light';
  });

  const [authState, setAuthState] = useState<{
    loading: boolean;
    configured: boolean;
    authenticated: boolean;
    publicUrl: string;
  }>({
    loading: true,
    configured: true,
    authenticated: false,
    publicUrl: typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000',
  });

  const [tab, setTab] = useState<Tab>('dashboard');
  const [applications, setApplications] = useState<Application[]>([]);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [cvs, setCvs] = useState<SavedCv[]>([]);

  const [atsCvId, setAtsCvId] = useState<string | null>(null);
  const [atsAppId, setAtsAppId] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const refreshData = useCallback(async () => {
    const [appsRes, statsRes, cvsRes] = await Promise.all([
      api.applications.list(),
      api.applications.stats(),
      api.cvs.list(),
    ]);
    setApplications(appsRes.items);
    setStats(statsRes);
    setCvs(cvsRes.items);
  }, []);

  const checkAuth = useCallback(async () => {
    try {
      const status = await api.auth.status();
      setAuthState({
        loading: false,
        configured: status.configured,
        authenticated: status.authenticated,
        publicUrl: status.publicUrl,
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
    setAuthState((prev) => ({ ...prev, authenticated: false }));
  };

  if (authState.loading) {
    return (
      <div className="auth-shell">
        <div className="text-muted">Chargement...</div>
      </div>
    );
  }

  if (!authState.authenticated) {
    return <AuthScreen configured={authState.configured} onSuccess={() => void checkAuth()} />;
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <BrandLogo size={26} />
          <h1 className="brand-title">Candidature Hub</h1>
        </div>

        <nav className="step-tabs" aria-label="Navigation principale">
          <button
            type="button"
            className={`step-tab ${tab === 'dashboard' ? 'active' : ''}`}
            onClick={() => setTab('dashboard')}
          >
            <LayoutDashboard size={14} />
            Tableau
            {stats && <span className="step-badge">{stats.total}</span>}
          </button>

          <button
            type="button"
            className={`step-tab ${tab === 'cvs' ? 'active' : ''}`}
            onClick={() => setTab('cvs')}
          >
            <FileText size={14} />
            Mes CV
            <span className="step-badge">{cvs.length}</span>
          </button>

          <button
            type="button"
            className={`step-tab ${tab === 'ats' ? 'active' : ''}`}
            onClick={() => setTab('ats')}
          >
            <Gauge size={14} />
            Analyseur ATS
          </button>

          <button
            type="button"
            className={`step-tab ${tab === 'mcp' ? 'active' : ''}`}
            onClick={() => setTab('mcp')}
          >
            <KeyRound size={14} />
            Accès IA / MCP
          </button>
        </nav>

        <div className="topbar-actions">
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
            aria-label="Se déconnecter"
            title="Se déconnecter"
          >
            <LogOut size={16} />
          </button>
        </div>
      </header>

      <main className="hub-main">
        {tab === 'dashboard' && (
          <DashboardView
            applications={applications}
            stats={stats}
            cvs={cvs}
            onRefresh={refreshData}
            onOpenInAts={(app) => {
              setAtsAppId(app.id);
              setAtsCvId(app.cv_id);
              setTab('ats');
            }}
          />
        )}

        {tab === 'cvs' && (
          <CvLibraryView
            cvs={cvs}
            onRefresh={refreshData}
            onAnalyzeCv={(cv) => {
              setAtsCvId(cv.id);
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

        {tab === 'mcp' && <McpAccessView publicUrl={authState.publicUrl} />}
      </main>
    </div>
  );
}
