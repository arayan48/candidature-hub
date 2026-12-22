import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Calendar,
  FileText,
  Gauge,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Search,
  Settings,
  Sun,
  X,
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
import { BrandLogo, SkeletonPage } from './components/ui';
import { CommandPalette } from './components/CommandPalette';
import { SetupWizard } from './pages/SetupWizard';
import { AuthPage } from './pages/AuthPage';
import { ApplicationsPage } from './pages/ApplicationsPage';

const AgendaPage = lazy(() => import('./pages/AgendaPage').then((m) => ({ default: m.AgendaPage })));
const DocumentsPage = lazy(() =>
  import('./pages/DocumentsPage').then((m) => ({ default: m.DocumentsPage }))
);
const AtsPage = lazy(() => import('./pages/AtsPage').then((m) => ({ default: m.AtsPage })));
const StatsPage = lazy(() => import('./pages/StatsPage').then((m) => ({ default: m.StatsPage })));
const McpPage = lazy(() => import('./pages/McpPage').then((m) => ({ default: m.McpPage })));
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);

type Tab = 'applications' | 'agenda' | 'documents' | 'ats' | 'stats' | 'mcp' | 'settings';

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem('ch_theme');
      if (saved === 'light' || saved === 'dark') return saved;
    }
    return 'light';
  });

  const [mobileMenu, setMobileMenu] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [createTrigger, setCreateTrigger] = useState(0);
  const [extDrawerId, setExtDrawerId] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const [auth, setAuth] = useState<{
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
    hasUsers: true,
    publicUrl: typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000',
    oauth: { google: false, github: false },
  });

  const [tab, setTab] = useState<Tab>(() => {
    if (typeof window !== 'undefined') {
      const t = new URLSearchParams(window.location.search).get('tab');
      if (t === 'settings') return 'settings';
    }
    return 'applications';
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
      const s = await api.auth.status();
      setAuth({
        loading: false,
        authenticated: s.authenticated,
        user: s.user,
        allowSignup: s.allowSignup,
        hasUsers: s.hasUsers,
        publicUrl: s.publicUrl,
        oauth: s.oauth,
      });
      if (s.authenticated) await refreshData();
    } catch {
      setAuth((prev) => ({ ...prev, loading: false }));
    }
  }, [refreshData]);

  useEffect(() => {
    void checkAuth();
  }, [checkAuth]);

  if (auth.loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-50 dark:bg-zinc-950">
        <div className="h-6 w-6 rounded-full border-2 border-zinc-300 border-t-blue-600 animate-spin" />
      </div>
    );
  }

  if (!auth.authenticated || !auth.user) {
    if (!auth.hasUsers) {
      return <SetupWizard onCompleted={() => void checkAuth()} />;
    }
    return (
      <AuthPage
        allowSignup={auth.allowSignup}
        oauth={auth.oauth}
        authError={authError}
        onSuccess={() => void checkAuth()}
      />
    );
  }

  const mainNav: { id: Tab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'applications', label: 'Candidatures', icon: <LayoutDashboard size={15} />, badge: analytics?.total },
    { id: 'agenda', label: 'Agenda', icon: <Calendar size={15} />, badge: analytics?.followupsDue || undefined },
    { id: 'documents', label: 'Documents', icon: <FileText size={15} /> },
    { id: 'ats', label: 'Analyseur ATS', icon: <Gauge size={15} /> },
    { id: 'stats', label: 'Statistiques', icon: <BarChart3 size={15} /> },
  ];

  const systemNav: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: 'mcp', label: 'Clés MCP', icon: <KeyRound size={15} /> },
    { id: 'settings', label: 'Paramètres', icon: <Settings size={15} /> },
  ];

  const selectTab = (next: Tab) => {
    setTab(next);
    setMobileMenu(false);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-zinc-50 border-r border-zinc-200 dark:bg-zinc-900/60 dark:border-zinc-800">
      <div>
        <div className="flex h-14 items-center justify-between px-4 border-b border-zinc-200 dark:border-zinc-800">
          <button
            type="button"
            onClick={() => selectTab('applications')}
            aria-label="Accueil"
            className="inline-flex items-center cursor-pointer"
          >
            <BrandLogo size={26} />
          </button>
          <button
            type="button"
            onClick={() => setMobileMenu(false)}
            className="md:hidden inline-flex h-7 w-7 items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-200/60 dark:hover:bg-zinc-800"
            aria-label="Fermer le menu"
          >
            <X size={16} />
          </button>
        </div>

        <div className="px-2.5 pt-2.5 pb-1">
          <button
            type="button"
            onClick={() => setCmdOpen(true)}
            className="flex w-full items-center justify-between rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-500 hover:border-zinc-300 hover:text-zinc-800 cursor-pointer dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400 dark:hover:border-zinc-700"
          >
            <span className="flex items-center gap-2">
              <Search size={13} />
              Rechercher...
            </span>
            <kbd className="font-mono text-[10px] text-zinc-400">⌘K</kbd>
          </button>
        </div>

        <nav className="p-2.5 space-y-0.5" aria-label="Navigation principale">
          {mainNav.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectTab(item.id)}
                className={`flex w-full items-center justify-between rounded-md px-2.5 py-2 text-[13px] font-medium cursor-pointer transition-colors ${
                  active
                    ? 'bg-zinc-200/80 text-zinc-950 dark:bg-zinc-800 dark:text-zinc-50'
                    : 'text-zinc-600 hover:bg-zinc-200/50 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/60 dark:hover:text-zinc-100'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  {item.icon}
                  {item.label}
                </span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="font-mono text-[11px] tabular-nums text-zinc-500 dark:text-zinc-400">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="mx-3 my-1 border-t border-zinc-200 dark:border-zinc-800" />

        <nav className="p-2.5 space-y-0.5" aria-label="Système">
          {systemNav.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectTab(item.id)}
                className={`flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] font-medium cursor-pointer transition-colors ${
                  active
                    ? 'bg-zinc-200/80 text-zinc-950 dark:bg-zinc-800 dark:text-zinc-50'
                    : 'text-zinc-600 hover:bg-zinc-200/50 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/60 dark:hover:text-zinc-100'
                }`}
              >
                {item.icon}
                {item.label}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-zinc-200 p-3 dark:border-zinc-800">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-medium text-zinc-900 dark:text-zinc-100 truncate">
              {auth.user.name}
            </div>
            <div className="text-[11px] text-zinc-500 truncate">{auth.user.email}</div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
              title={theme === 'light' ? 'Mode sombre' : 'Mode clair'}
              aria-label={theme === 'light' ? 'Mode sombre' : 'Mode clair'}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-200/70 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 cursor-pointer"
            >
              {theme === 'light' ? <Moon size={14} /> : <Sun size={14} />}
            </button>
            <button
              type="button"
              onClick={async () => {
                await api.auth.logout();
                setAuth((prev) => ({ ...prev, authenticated: false, user: null }));
              }}
              title="Déconnexion"
              aria-label="Déconnexion"
              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-200/70 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 cursor-pointer"
            >
              <LogOut size={14} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-white dark:bg-zinc-950">
      {/* Sidebar desktop */}
      <aside className="hidden md:block w-56 shrink-0">{sidebarContent}</aside>

      {/* Sidebar mobile */}
      {mobileMenu && (
        <div className="fixed inset-0 z-50 flex md:hidden bg-black/40" onClick={() => setMobileMenu(false)}>
          <aside className="w-60 h-full" onClick={(e) => e.stopPropagation()}>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Workspace */}
      <div className="flex flex-1 flex-col min-w-0 overflow-y-auto">
        <div className="flex md:hidden h-12 items-center justify-between border-b border-zinc-200 px-4 dark:border-zinc-800">
          <button
            type="button"
            onClick={() => setMobileMenu(true)}
            aria-label="Menu"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-zinc-600 dark:text-zinc-300"
          >
            <Menu size={18} />
          </button>
          <BrandLogo size={24} />
          <div className="w-8" />
        </div>

        <main className="flex-1">
          {tab === 'applications' && (
            <ApplicationsPage
              applications={applications}
              analytics={analytics}
              cvs={cvs}
              letters={letters}
              externalCreateTrigger={createTrigger}
              externalDrawerId={extDrawerId}
              onClearExternalDrawer={() => setExtDrawerId(null)}
              onRefresh={refreshData}
              onOpenInAts={(app) => {
                setAtsAppId(app.id);
                setAtsCvId(app.cv_id);
                setTab('ats');
              }}
            />
          )}

          <Suspense fallback={<SkeletonPage />}>
            {tab === 'agenda' && (
              <AgendaPage
                applications={applications}
                interviews={interviews}
                user={auth.user}
                onRefresh={refreshData}
              />
            )}

            {tab === 'documents' && (
              <DocumentsPage
                cvs={cvs}
                letters={letters}
                onRefresh={refreshData}
                onAnalyzeCv={(cv) => {
                  setAtsCvId(cv.id);
                  setTab('ats');
                }}
                onAnalyzeLetter={() => setTab('ats')}
              />
            )}

            {tab === 'ats' && (
              <AtsPage
                cvs={cvs}
                applications={applications}
                initialCvId={atsCvId}
                initialApplicationId={atsAppId}
                onRefresh={refreshData}
              />
            )}

            {tab === 'stats' && <StatsPage analytics={analytics} />}

            {tab === 'mcp' && <McpPage publicUrl={auth.publicUrl} />}

            {tab === 'settings' && (
              <SettingsPage user={auth.user} oauth={auth.oauth} onUserUpdated={checkAuth} />
            )}
          </Suspense>
        </main>
      </div>

      <CommandPalette
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        applications={applications}
        theme={theme}
        onSelectTab={(t) => selectTab(t)}
        onSelectApplication={(app) => {
          selectTab('applications');
          setExtDrawerId(app.id);
        }}
        onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
        onQuickCreate={() => {
          selectTab('applications');
          setCreateTrigger((n) => n + 1);
        }}
      />
    </div>
  );
}
