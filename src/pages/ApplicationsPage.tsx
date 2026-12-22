import React, { useMemo, useState } from 'react';
import {
  Bell,
  Columns3,
  Download,
  ExternalLink,
  FileText,
  Gauge,
  List,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { api } from '../api';
import {
  type AnalyticsData,
  type Application,
  type ApplicationCategory,
  type ApplicationPriority,
  type ApplicationStatus,
  CATEGORY_LABELS,
  type CoverLetter,
  PRIORITY_LABELS,
  type SavedCv,
  STATUS_LABELS,
} from '../types';
import {
  Button,
  categoryClass,
  Field,
  inputClass,
  Modal,
  PageHeader,
  selectClass,
  selectSmClass,
  statusClass,
  textareaClass,
} from '../components/ui';
import { ApplicationDrawer } from './ApplicationDrawer';

interface ApplicationsPageProps {
  applications: Application[];
  analytics: AnalyticsData | null;
  cvs: SavedCv[];
  letters: CoverLetter[];
  externalCreateTrigger?: number;
  externalDrawerId?: string | null;
  onClearExternalDrawer?: () => void;
  onRefresh: () => Promise<void>;
  onOpenInAts: (app: Application) => void;
}

const CATEGORIES: { id: '' | ApplicationCategory; label: string }[] = [
  { id: '', label: 'Tout' },
  { id: 'alternance', label: 'Alternance' },
  { id: 'stage', label: 'Stage' },
  { id: 'job_etudiant', label: 'Job étudiant' },
  { id: 'cdi_cdd', label: 'CDI / CDD' },
];

const STATUSES: ApplicationStatus[] = [
  'a_postuler',
  'postule',
  'relance',
  'entretien_rh',
  'entretien_tech',
  'positif',
  'negatif',
  'sans_reponse',
];

const KANBAN_COLS: { id: ApplicationStatus; label: string }[] = [
  { id: 'a_postuler', label: 'À postuler' },
  { id: 'postule', label: 'Postulé' },
  { id: 'relance', label: 'Relancé' },
  { id: 'entretien_rh', label: 'Entretien RH' },
  { id: 'entretien_tech', label: 'Technique' },
  { id: 'positif', label: 'Positif' },
  { id: 'negatif', label: 'Négatif' },
];

function emptyForm(): Partial<Application> {
  return {
    company: '',
    role: '',
    category: 'alternance',
    status: 'postule',
    priority: 'normale',
    location: '',
    work_mode: '',
    salary: '',
    rhythm: '',
    url: '',
    applied_at: new Date().toISOString().slice(0, 10),
    next_followup_at: null,
    cv_id: null,
    letter_id: null,
    ats_score: null,
    offer_text: '',
    notes: '',
  };
}

export const ApplicationsPage: React.FC<ApplicationsPageProps> = ({
  applications,
  analytics,
  cvs,
  letters,
  externalCreateTrigger,
  externalDrawerId,
  onClearExternalDrawer,
  onRefresh,
  onOpenInAts,
}) => {
  const [viewMode, setViewMode] = useState<'table' | 'kanban'>('table');
  const [categoryFilter, setCategoryFilter] = useState<'' | ApplicationCategory>('');
  const [statusFilter, setStatusFilter] = useState<'' | ApplicationStatus>('');
  const [search, setSearch] = useState('');

  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<ApplicationStatus | null>(null);

  const [drawerId, setDrawerId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Partial<Application>>(emptyForm());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  React.useEffect(() => {
    if (externalCreateTrigger && externalCreateTrigger > 0) {
      setEditingId(null);
      setForm(emptyForm());
      setError(null);
      setModalOpen(true);
    }
  }, [externalCreateTrigger]);

  React.useEffect(() => {
    if (externalDrawerId) {
      setDrawerId(externalDrawerId);
      onClearExternalDrawer?.();
    }
  }, [externalDrawerId, onClearExternalDrawer]);

  const today = new Date().toISOString().slice(0, 10);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return applications.filter((a) => {
      if (categoryFilter && a.category !== categoryFilter) return false;
      if (statusFilter && a.status !== statusFilter) return false;
      if (q) {
        const hay = `${a.company} ${a.role} ${a.location} ${a.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [applications, categoryFilter, statusFilter, search]);

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm());
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (app: Application) => {
    setEditingId(app.id);
    setForm({ ...app });
    setError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload = {
        ...form,
        cv_id: form.cv_id || null,
        letter_id: form.letter_id || null,
        applied_at: form.applied_at || null,
        next_followup_at: form.next_followup_at || null,
      };
      if (editingId) await api.applications.update(editingId, payload);
      else await api.applications.create(payload);
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur d’enregistrement');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col min-h-full">
      <PageHeader
        title="Candidatures"
        right={
          <>
            <a
              href="/api/applications/export/csv"
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-3 text-[13px] font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <Download size={14} />
              CSV
            </a>
            <Button variant="primary" onClick={openCreate}>
              <Plus size={14} />
              Nouvelle
            </Button>
          </>
        }
      />

      {/* Bande de métriques sobre et dense (style Linear/Stripe) */}
      {analytics && (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-zinc-200 bg-zinc-50/70 px-6 py-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-900/40">
          <div className="flex items-center gap-1.5">
            <span className="text-zinc-500">Total</span>
            <span className="font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
              {analytics.total}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-zinc-500">Semaine</span>
            <span className="font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
              {analytics.thisWeekCount}/{analytics.weeklyGoal}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-zinc-500">À relancer</span>
            <span
              className={`font-semibold tabular-nums ${
                analytics.followupsDue > 0
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-zinc-900 dark:text-zinc-100'
              }`}
            >
              {analytics.followupsDue}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-zinc-500">Entretiens</span>
            <span className="font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
              {analytics.interviewsCount}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-zinc-500">Positifs</span>
            <span className="font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
              {analytics.byStatus.positif}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-zinc-500">Refus</span>
            <span className="font-semibold tabular-nums text-red-600 dark:text-red-400">
              {analytics.byStatus.negatif}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-zinc-500">Réponse</span>
            <span className="font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
              {analytics.responseRate}%
            </span>
          </div>
        </div>
      )}

      {/* Barre de filtres */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 px-6 py-3 dark:border-zinc-800">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-md border border-zinc-200 bg-zinc-50 p-0.5 dark:border-zinc-800 dark:bg-zinc-900">
            {CATEGORIES.map((c) => (
              <button
                key={c.id || 'all'}
                type="button"
                onClick={() => setCategoryFilter(c.id)}
                className={`rounded px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
                  categoryFilter === c.id
                    ? 'bg-white text-zinc-900 shadow-2xs dark:bg-zinc-800 dark:text-zinc-100'
                    : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          <div className="inline-flex rounded-md border border-zinc-200 bg-zinc-50 p-0.5 dark:border-zinc-800 dark:bg-zinc-900">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              title="Tableau"
              className={`rounded px-2 py-1 cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-white text-zinc-900 shadow-2xs dark:bg-zinc-800 dark:text-zinc-100'
                  : 'text-zinc-500'
              }`}
            >
              <List size={14} />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('kanban')}
              title="Kanban"
              className={`rounded px-2 py-1 cursor-pointer ${
                viewMode === 'kanban'
                  ? 'bg-white text-zinc-900 shadow-2xs dark:bg-zinc-800 dark:text-zinc-100'
                  : 'text-zinc-500'
              }`}
            >
              <Columns3 size={14} />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            className={selectSmClass}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as '' | ApplicationStatus)}
            aria-label="Statut"
          >
            <option value="">Tous les statuts</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]}
              </option>
            ))}
          </select>

          <div className="relative">
            <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher..."
              className="h-8 w-52 rounded-md border border-zinc-200 bg-white pl-8 pr-3 text-xs text-zinc-900 outline-none focus:border-blue-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
            />
          </div>
        </div>
      </div>

      {/* Contenu */}
      <div className="flex-1 p-6">
        {viewMode === 'table' ? (
          filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-zinc-300 py-16 text-center dark:border-zinc-800">
              <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-3">
                Aucune candidature
              </p>
              <Button variant="primary" size="sm" onClick={openCreate}>
                <Plus size={14} />
                Ajouter une candidature
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
              <table className="w-full border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b border-zinc-200 bg-zinc-50 text-[11px] font-medium uppercase tracking-wider text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-400">
                    <th className="px-4 py-2.5">Entreprise & poste</th>
                    <th className="px-4 py-2.5">Type</th>
                    <th className="px-4 py-2.5">Statut</th>
                    <th className="px-4 py-2.5">Date</th>
                    <th className="px-4 py-2.5">CV</th>
                    <th className="px-4 py-2.5">ATS</th>
                    <th className="px-4 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                  {filtered.map((app) => {
                    const due =
                      ['postule', 'relance'].includes(app.status) &&
                      app.next_followup_at &&
                      app.next_followup_at <= today;
                    return (
                      <tr
                        key={app.id}
                        onClick={() => setDrawerId(app.id)}
                        className="cursor-pointer transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-900/60"
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-zinc-200 bg-zinc-50 text-xs font-semibold text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
                              {app.company.trim().slice(0, 1).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                {app.priority === 'haute' && (
                                  <span className="h-1.5 w-1.5 rounded-full bg-red-500 shrink-0" title="Priorité haute" />
                                )}
                                <span className="font-medium text-zinc-900 dark:text-zinc-100 truncate">
                                  {app.company}
                                </span>
                                {app.url && (
                                  <a
                                    href={app.url}
                                    target="_blank"
                                    rel="noreferrer"
                                    onClick={(e) => e.stopPropagation()}
                                    className="text-zinc-400 hover:text-blue-600"
                                  >
                                    <ExternalLink size={12} />
                                  </a>
                                )}
                              </div>
                              <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 truncate">
                                {app.role}
                                {app.location ? ` · ${app.location}` : ''}
                                {app.salary ? ` · ${app.salary}` : ''}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className={`inline-flex rounded px-2 py-0.5 text-xs font-medium ${categoryClass(app.category)}`}>
                            {CATEGORY_LABELS[app.category]}
                          </span>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          <select
                            value={app.status}
                            onChange={async (e) => {
                              await api.applications.update(app.id, {
                                status: e.target.value as ApplicationStatus,
                              });
                              await onRefresh();
                            }}
                            className={`rounded px-2 py-1 text-xs font-medium border-0 outline-none cursor-pointer ${statusClass(app.status)}`}
                          >
                            {STATUSES.map((s) => (
                              <option key={s} value={s}>
                                {STATUS_LABELS[s]}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap font-mono text-xs tabular-nums text-zinc-600 dark:text-zinc-400">
                          <div>{app.applied_at || '—'}</div>
                          {due && (
                            <span className="mt-0.5 inline-flex items-center gap-1 rounded bg-amber-50 px-1.5 py-0.5 text-[11px] font-sans font-medium text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
                              <Bell size={10} />À relancer
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          {app.cv_name ? (
                            <span className="inline-flex max-w-40 items-center gap-1.5 truncate rounded bg-zinc-100 px-2 py-0.5 text-xs text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                              <FileText size={12} className="shrink-0" />
                              <span className="truncate">{app.cv_name}</span>
                            </span>
                          ) : (
                            <span className="text-zinc-400">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          {app.ats_score !== null ? (
                            <span
                              className={`inline-flex min-w-8 justify-center rounded px-1.5 py-0.5 font-mono text-xs font-semibold tabular-nums ${
                                app.ats_score >= 75
                                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                                  : app.ats_score >= 50
                                    ? 'bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300'
                                    : 'bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-300'
                              }`}
                            >
                              {app.ats_score}
                            </span>
                          ) : (
                            <span className="text-zinc-400">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-right" onClick={(e) => e.stopPropagation()}>
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              title="Analyser ATS"
                              onClick={() => onOpenInAts(app)}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 cursor-pointer"
                            >
                              <Gauge size={14} />
                            </button>
                            <button
                              type="button"
                              title="Modifier"
                              onClick={() => openEdit(app)}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 cursor-pointer"
                            >
                              <Pencil size={14} />
                            </button>
                            <button
                              type="button"
                              title="Supprimer"
                              onClick={async () => {
                                if (!window.confirm(`Supprimer ${app.company} ?`)) return;
                                await api.applications.delete(app.id);
                                await onRefresh();
                              }}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-zinc-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/15 cursor-pointer"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : (
          <div className="flex gap-3 overflow-x-auto pb-4">
            {KANBAN_COLS.map((col) => {
              const items = filtered.filter((a) => a.status === col.id);
              const isOver = dragOverCol === col.id;
              return (
                <div
                  key={col.id}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (dragOverCol !== col.id) setDragOverCol(col.id);
                  }}
                  onDragLeave={() => {
                    if (dragOverCol === col.id) setDragOverCol(null);
                  }}
                  onDrop={async (e) => {
                    e.preventDefault();
                    const droppedId = e.dataTransfer.getData('text/plain') || draggingId;
                    setDragOverCol(null);
                    setDraggingId(null);
                    if (!droppedId) return;
                    const target = applications.find((a) => a.id === droppedId);
                    if (!target || target.status === col.id) return;
                    await api.applications.update(droppedId, { status: col.id });
                    await onRefresh();
                  }}
                  className={`w-64 shrink-0 rounded-lg border p-2.5 transition-colors ${
                    isOver
                      ? 'border-blue-500 bg-blue-50/50 dark:border-blue-500 dark:bg-blue-500/10'
                      : 'border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900/50'
                  }`}
                >
                  <div className="flex items-center justify-between px-1 pb-2 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    <span>{col.label}</span>
                    <span className="font-mono text-zinc-400">{items.length}</span>
                  </div>
                  <div className="space-y-2 min-h-24">
                    {items.map((app) => (
                      <div
                        key={app.id}
                        draggable
                        onDragStart={(e) => {
                          setDraggingId(app.id);
                          e.dataTransfer.setData('text/plain', app.id);
                          e.dataTransfer.effectAllowed = 'move';
                        }}
                        onDragEnd={() => {
                          setDraggingId(null);
                          setDragOverCol(null);
                        }}
                        onClick={() => setDrawerId(app.id)}
                        className={`rounded-md border border-zinc-200 bg-white p-2.5 shadow-2xs hover:border-zinc-300 cursor-grab active:cursor-grabbing dark:border-zinc-800 dark:bg-zinc-950 dark:hover:border-zinc-700 ${
                          draggingId === app.id ? 'opacity-50' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1.5">
                          <span className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${categoryClass(app.category)}`}>
                            {CATEGORY_LABELS[app.category]}
                          </span>
                          {app.ats_score !== null && (
                            <span className="font-mono text-[11px] text-zinc-500">{app.ats_score}</span>
                          )}
                        </div>
                        <div className="text-[13px] font-medium text-zinc-900 dark:text-zinc-100">
                          {app.company}
                        </div>
                        <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                          {app.role}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <ApplicationDrawer
        applicationId={drawerId}
        onClose={() => setDrawerId(null)}
        onRefresh={onRefresh}
        onOpenInAts={(app) => {
          setDrawerId(null);
          onOpenInAts(app);
        }}
        onEdit={(app) => {
          setDrawerId(null);
          openEdit(app);
        }}
      />

      <Modal
        open={modalOpen}
        title={editingId ? 'Modifier la candidature' : 'Nouvelle candidature'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Entreprise *">
              <input className={inputClass} required value={form.company || ''} onChange={(e) => setForm({ ...form, company: e.target.value })} />
            </Field>
            <Field label="Poste *">
              <input className={inputClass} required value={form.role || ''} onChange={(e) => setForm({ ...form, role: e.target.value })} />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="Type">
              <select className={selectClass} value={form.category || 'alternance'} onChange={(e) => setForm({ ...form, category: e.target.value as ApplicationCategory })}>
                <option value="alternance">Alternance</option>
                <option value="stage">Stage</option>
                <option value="job_etudiant">Job étudiant</option>
                <option value="cdi_cdd">CDI / CDD</option>
              </select>
            </Field>
            <Field label="Statut">
              <select className={selectClass} value={form.status || 'postule'} onChange={(e) => setForm({ ...form, status: e.target.value as ApplicationStatus })}>
                {STATUSES.map((s) => (
                  <option key={s} value={s}>{STATUS_LABELS[s]}</option>
                ))}
              </select>
            </Field>
            <Field label="Priorité">
              <select className={selectClass} value={form.priority || 'normale'} onChange={(e) => setForm({ ...form, priority: e.target.value as ApplicationPriority })}>
                {(['haute', 'normale', 'basse'] as ApplicationPriority[]).map((p) => (
                  <option key={p} value={p}>{PRIORITY_LABELS[p]}</option>
                ))}
              </select>
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="Lieu">
              <input className={inputClass} value={form.location || ''} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="Lille, Paris..." />
            </Field>
            <Field label="Rémunération">
              <input className={inputClass} value={form.salary || ''} onChange={(e) => setForm({ ...form, salary: e.target.value })} placeholder="1 200 €/mois" />
            </Field>
            <Field label="Rythme">
              <input className={inputClass} value={form.rhythm || ''} onChange={(e) => setForm({ ...form, rhythm: e.target.value })} placeholder="3 sem. / 1 sem." />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="Date candidature">
              <input type="date" className={inputClass} value={form.applied_at || ''} onChange={(e) => setForm({ ...form, applied_at: e.target.value || null })} />
            </Field>
            <Field label="Date relance">
              <input type="date" className={inputClass} value={form.next_followup_at || ''} onChange={(e) => setForm({ ...form, next_followup_at: e.target.value || null })} />
            </Field>
            <Field label="Mode">
              <input className={inputClass} value={form.work_mode || ''} onChange={(e) => setForm({ ...form, work_mode: e.target.value })} placeholder="Hybride, Présentiel..." />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="CV utilisé">
              <select className={selectClass} value={form.cv_id || ''} onChange={(e) => setForm({ ...form, cv_id: e.target.value || null })}>
                <option value="">Aucun</option>
                {cvs.map((cv) => (
                  <option key={cv.id} value={cv.id}>{cv.name}</option>
                ))}
              </select>
            </Field>
            <Field label="Lettre de motivation">
              <select className={selectClass} value={form.letter_id || ''} onChange={(e) => setForm({ ...form, letter_id: e.target.value || null })}>
                <option value="">Aucune</option>
                {letters.map((l) => (
                  <option key={l.id} value={l.id}>{l.name}</option>
                ))}
              </select>
            </Field>
          </div>

          <Field label="Lien de l’offre">
            <input type="url" className={inputClass} value={form.url || ''} onChange={(e) => setForm({ ...form, url: e.target.value })} placeholder="https://..." />
          </Field>

          <Field label="Texte de l’offre">
            <textarea className={textareaClass} rows={3} value={form.offer_text || ''} onChange={(e) => setForm({ ...form, offer_text: e.target.value })} />
          </Field>

          <Field label="Notes">
            <textarea className={textareaClass} rows={2} value={form.notes || ''} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </Field>

          {error && (
            <div className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-500/15 dark:text-red-300">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button onClick={() => setModalOpen(false)}>Annuler</Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'Enregistrement...' : editingId ? 'Mettre à jour' : 'Ajouter'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
