import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Briefcase,
  Calendar,
  FileText,
  Gauge,
  KeyRound,
  LayoutDashboard,
  Moon,
  Plus,
  Search,
  Settings,
  Sun,
} from 'lucide-react';
import type { Application } from '../types';
import { STATUS_LABELS } from '../types';

export type NavTab =
  | 'applications'
  | 'agenda'
  | 'documents'
  | 'ats'
  | 'stats'
  | 'mcp'
  | 'settings';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  applications: Application[];
  theme: 'light' | 'dark';
  onSelectTab: (tab: NavTab) => void;
  onSelectApplication: (app: Application) => void;
  onToggleTheme: () => void;
  onQuickCreate: () => void;
}

interface CommandItem {
  id: string;
  group: string;
  label: string;
  meta?: string;
  icon: React.ReactNode;
  action: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onClose,
  applications,
  theme,
  onSelectTab,
  onSelectApplication,
  onToggleTheme,
  onQuickCreate,
}) => {
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIdx(0);
    }
  }, [open]);

  const items = useMemo<CommandItem[]>(() => {
    const base: CommandItem[] = [
      {
        id: 'action-new',
        group: 'Actions',
        label: 'Nouvelle candidature',
        icon: <Plus size={14} />,
        action: () => {
          onClose();
          onQuickCreate();
        },
      },
      {
        id: 'action-theme',
        group: 'Actions',
        label: theme === 'light' ? 'Passer en mode sombre' : 'Passer en mode clair',
        icon: theme === 'light' ? <Moon size={14} /> : <Sun size={14} />,
        action: () => {
          onToggleTheme();
          onClose();
        },
      },
      {
        id: 'nav-apps',
        group: 'Navigation',
        label: 'Candidatures',
        icon: <LayoutDashboard size={14} />,
        action: () => {
          onSelectTab('applications');
          onClose();
        },
      },
      {
        id: 'nav-agenda',
        group: 'Navigation',
        label: 'Agenda & Relances',
        icon: <Calendar size={14} />,
        action: () => {
          onSelectTab('agenda');
          onClose();
        },
      },
      {
        id: 'nav-docs',
        group: 'Navigation',
        label: 'Documents (CV & Lettres)',
        icon: <FileText size={14} />,
        action: () => {
          onSelectTab('documents');
          onClose();
        },
      },
      {
        id: 'nav-ats',
        group: 'Navigation',
        label: 'Analyseur ATS',
        icon: <Gauge size={14} />,
        action: () => {
          onSelectTab('ats');
          onClose();
        },
      },
      {
        id: 'nav-stats',
        group: 'Navigation',
        label: 'Statistiques',
        icon: <BarChart3 size={14} />,
        action: () => {
          onSelectTab('stats');
          onClose();
        },
      },
      {
        id: 'nav-mcp',
        group: 'Navigation',
        label: 'Clés MCP',
        icon: <KeyRound size={14} />,
        action: () => {
          onSelectTab('mcp');
          onClose();
        },
      },
      {
        id: 'nav-settings',
        group: 'Navigation',
        label: 'Paramètres',
        icon: <Settings size={14} />,
        action: () => {
          onSelectTab('settings');
          onClose();
        },
      },
    ];

    const appItems: CommandItem[] = applications.slice(0, 20).map((a) => ({
      id: `app-${a.id}`,
      group: 'Candidatures',
      label: `${a.company} — ${a.role}`,
      meta: STATUS_LABELS[a.status],
      icon: <Briefcase size={14} />,
      action: () => {
        onSelectApplication(a);
        onClose();
      },
    }));

    const all = [...base, ...appItems];
    const q = query.trim().toLowerCase();
    if (!q) return all.slice(0, 12);
    return all.filter(
      (i) => i.label.toLowerCase().includes(q) || (i.meta && i.meta.toLowerCase().includes(q))
    );
  }, [applications, query, theme, onClose, onQuickCreate, onSelectApplication, onSelectTab, onToggleTheme]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIdx((i) => Math.min(items.length - 1, i + 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIdx((i) => Math.max(0, i - 1));
      } else if (e.key === 'Enter' && items[activeIdx]) {
        e.preventDefault();
        items[activeIdx].action();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, items, activeIdx, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/45 pt-[14vh] px-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-zinc-200 px-3.5 py-2.5 dark:border-zinc-800">
          <Search size={15} className="text-zinc-400 shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher une candidature ou une action..."
            autoFocus
            className="w-full bg-transparent text-sm text-zinc-900 outline-none dark:text-zinc-100"
          />
          <kbd className="rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400 dark:border-zinc-700 dark:bg-zinc-800">
            ESC
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-1.5">
          {items.length === 0 ? (
            <div className="py-8 text-center text-xs text-zinc-500">Aucun résultat.</div>
          ) : (
            items.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onMouseEnter={() => setActiveIdx(idx)}
                onClick={item.action}
                className={`flex w-full items-center justify-between gap-3 rounded-md px-2.5 py-2 text-left text-[13px] cursor-pointer ${
                  idx === activeIdx
                    ? 'bg-blue-600 text-white'
                    : 'text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className={idx === activeIdx ? 'text-blue-100' : 'text-zinc-400'}>
                    {item.icon}
                  </span>
                  <span className="truncate">{item.label}</span>
                </span>
                {item.meta && (
                  <span
                    className={`shrink-0 text-[11px] ${
                      idx === activeIdx ? 'text-blue-100' : 'text-zinc-400'
                    }`}
                  >
                    {item.meta}
                  </span>
                )}
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
