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
  X,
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
import { ApplicationDrawer } from './ApplicationDrawer';

interface DashboardViewProps {
  applications: Application[];
  analytics: AnalyticsData | null;
  cvs: SavedCv[];
  letters: CoverLetter[];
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

const KANBAN_COLUMNS: { id: ApplicationStatus; label: string }[] = [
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
    start_date: '',
    url: '',
    applied_at: new Date().toISOString().slice(0, 10),
    response_at: null,
    next_followup_at: null,
    cv_id: null,
    letter_id: null,
    ats_score: null,
    offer_text: '',
    notes: '',
  };
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  applications,
  analytics,
  cvs,
  letters,
  onRefresh,
  onOpenInAts,
}) => {
  const [viewMode, setViewMode] = useState<'table' | 'kanban'>('table');
  const [categoryFilter, setCategoryFilter] = useState<'' | ApplicationCategory>('');
  const [statusFilter, setStatusFilter] = useState<'' | ApplicationStatus>('');
  const [search, setSearch] = useState('');

  const [drawerId, setDrawerId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Partial<Application>>(emptyForm());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
        response_at: form.response_at || null,
        next_followup_at: form.next_followup_at || null,
        ats_score:
          form.ats_score === null || form.ats_score === undefined || Number.isNaN(Number(form.ats_score))
            ? null
            : Number(form.ats_score),
      };
      if (editingId) {
        await api.applications.update(editingId, payload);
      } else {
        await api.applications.create(payload);
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur d’enregistrement');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickStatus = async (app: Application, nextStatus: ApplicationStatus) => {
    await api.applications.update(app.id, { status: nextStatus });
    await onRefresh();
  };

  const handleDelete = async (app: Application) => {
    if (!window.confirm(`Supprimer la candidature chez ${app.company} ?`)) return;
    await api.applications.delete(app.id);
    if (drawerId === app.id) setDrawerId(null);
    await onRefresh();
  };

  const goalPct = analytics
    ? Math.min(100, Math.round((analytics.thisWeekCount / Math.max(1, analytics.weeklyGoal)) * 100))
    : 0;

  return (
    <div className="hub-container">
      <div className="page-head">
        <h2 className="page-title">Candidatures</h2>
        <div className="toolbar-right">
          <a href="/api/applications/export/csv" className="btn-secondary">
            <Download size={14} />
            Export CSV
          </a>
          <button type="button" className="btn-primary" onClick={openCreate}>
            <Plus size={15} />
            Nouvelle candidature
          </button>
        </div>
      </div>

      {analytics && (
        <div className="kpi-grid">
          <div className="kpi-card">
            <span className="kpi-label">Total</span>
            <div className="kpi-value">{analytics.total}</div>
            <div className="kpi-meta">
              {analytics.byCategory.alternance} alt. · {analytics.byCategory.stage} stage ·{' '}
              {analytics.byCategory.job_etudiant} job
            </div>
          </div>

          <div className="kpi-card">
            <span className="kpi-label">Objectif semaine</span>
            <div className="kpi-value">
              {analytics.thisWeekCount}/{analytics.weeklyGoal}
            </div>
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${goalPct}%` }} />
            </div>
          </div>

          <div className="kpi-card">
            <span className="kpi-label">À relancer</span>
            <div className={`kpi-value ${analytics.followupsDue > 0 ? 'kpi-val-warn' : ''}`}>
              {analytics.followupsDue}
            </div>
            <div className="kpi-meta">{analytics.upcomingInterviews} entretien(s) à venir</div>
          </div>

          <div className="kpi-card">
            <span className="kpi-label">Entretiens</span>
            <div className="kpi-value">{analytics.interviewsCount}</div>
            <div className="kpi-meta">Taux de réponse : {analytics.responseRate}%</div>
          </div>

          <div className="kpi-card">
            <span className="kpi-label">Positifs / Négatifs</span>
            <div className="kpi-value">
              <span className="kpi-val-good">{analytics.byStatus.positif}</span>
              <span className="text-muted"> / </span>
              <span className="kpi-val-bad">{analytics.byStatus.negatif}</span>
            </div>
            <div className="kpi-meta">{analytics.byStatus.sans_reponse} sans réponse</div>
          </div>
        </div>
      )}

      <div className="toolbar">
        <div className="toolbar-left">
          <div className="pill-group" role="tablist">
            {CATEGORIES.map((c) => (
              <button
                key={c.id || 'all'}
                type="button"
                className={`pill-btn ${categoryFilter === c.id ? 'active' : ''}`}
                onClick={() => setCategoryFilter(c.id)}
              >
                {c.label}
              </button>
            ))}
          </div>

          <div className="pill-group" role="group" aria-label="Affichage">
            <button
              type="button"
              className={`pill-btn ${viewMode === 'table' ? 'active' : ''}`}
              onClick={() => setViewMode('table')}
              title="Vue tableau"
            >
              <List size={14} />
            </button>
            <button
              type="button"
              className={`pill-btn ${viewMode === 'kanban' ? 'active' : ''}`}
              onClick={() => setViewMode('kanban')}
              title="Vue Kanban"
            >
              <Columns3 size={14} />
            </button>
          </div>
        </div>

        <div className="toolbar-right">
          <select
            className="field-select"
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

          <div className="search-box">
            <Search size={14} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher..."
            />
          </div>
        </div>
      </div>

      {viewMode === 'table' ? (
        <div className="table-card">
          {filtered.length === 0 ? (
            <div className="empty-state">
              <p>Aucune candidature.</p>
              <button type="button" className="btn-secondary" onClick={openCreate}>
                <Plus size={14} />
                Ajouter une candidature
              </button>
            </div>
          ) : (
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Entreprise & Poste</th>
                    <th>Type</th>
                    <th>Statut</th>
                    <th>Date / Relance</th>
                    <th>CV</th>
                    <th>ATS</th>
                    <th className="col-actions">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((app) => {
                    const due =
                      ['postule', 'relance'].includes(app.status) &&
                      app.next_followup_at &&
                      app.next_followup_at <= today;
                    return (
                      <tr key={app.id} className="row-clickable" onClick={() => setDrawerId(app.id)}>
                        <td>
                          <div className="cell-primary">
                            {app.priority === 'haute' && (
                              <span className="prio-dot prio-haute" title="Priorité haute" />
                            )}
                            <span className="cell-company">{app.company}</span>
                            {app.url && (
                              <a
                                href={app.url}
                                target="_blank"
                                rel="noreferrer"
                                className="icon-link"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <ExternalLink size={13} />
                              </a>
                            )}
                          </div>
                          <div className="cell-sub">
                            {app.role}
                            {app.location ? ` · ${app.location}` : ''}
                            {app.salary ? ` · ${app.salary}` : ''}
                          </div>
                        </td>
                        <td>
                          <span className={`cat-badge cat-${app.category}`}>
                            {CATEGORY_LABELS[app.category]}
                          </span>
                        </td>
                        <td onClick={(e) => e.stopPropagation()}>
                          <select
                            className={`status-select status-${app.status}`}
                            value={app.status}
                            onChange={(e) =>
                              handleQuickStatus(app, e.target.value as ApplicationStatus)
                            }
                          >
                            {STATUSES.map((s) => (
                              <option key={s} value={s}>
                                {STATUS_LABELS[s]}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="cell-mono">
                          <div>{app.applied_at || '—'}</div>
                          {due ? (
                            <div className="due-tag">
                              <Bell size={11} />À relancer
                            </div>
                          ) : (
                            app.next_followup_at && (
                              <div className="cell-sub">Rel. {app.next_followup_at}</div>
                            )
                          )}
                        </td>
                        <td>
                          {app.cv_name ? (
                            <span className="cv-chip">
                              <FileText size={12} />
                              {app.cv_name}
                            </span>
                          ) : (
                            <span className="text-muted">—</span>
                          )}
                        </td>
                        <td>
                          {app.ats_score !== null ? (
                            <span
                              className={`score-pill ${
                                app.ats_score >= 75
                                  ? 'tone-good'
                                  : app.ats_score >= 50
                                    ? 'tone-warn'
                                    : 'tone-bad'
                              }`}
                            >
                              {app.ats_score}
                            </span>
                          ) : (
                            <span className="text-muted">—</span>
                          )}
                        </td>
                        <td className="col-actions" onClick={(e) => e.stopPropagation()}>
                          <div className="row-actions">
                            <button
                              type="button"
                              className="icon-btn"
                              title="Analyse ATS"
                              onClick={() => onOpenInAts(app)}
                            >
                              <Gauge size={14} />
                            </button>
                            <button
                              type="button"
                              className="icon-btn"
                              title="Modifier"
                              onClick={() => openEdit(app)}
                            >
                              <Pencil size={14} />
                            </button>
                            <button
                              type="button"
                              className="icon-btn icon-btn-danger"
                              title="Supprimer"
                              onClick={() => handleDelete(app)}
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
          )}
        </div>
      ) : (
        <div className="kanban-board">
          {KANBAN_COLUMNS.map((col) => {
            const colItems = filtered.filter((a) => a.status === col.id);
            return (
              <div key={col.id} className="kanban-col">
                <div className="kanban-col-head">
                  <span>{col.label}</span>
                  <span className="kanban-count">{colItems.length}</span>
                </div>
                <div className="kanban-list">
                  {colItems.map((app) => (
                    <div
                      key={app.id}
                      className="kanban-card"
                      onClick={() => setDrawerId(app.id)}
                    >
                      <div className="kanban-card-top">
                        <span className={`cat-badge cat-${app.category}`}>
                          {CATEGORY_LABELS[app.category]}
                        </span>
                        {app.ats_score !== null && (
                          <span className="cell-mono">{app.ats_score}</span>
                        )}
                      </div>
                      <div className="cell-company">{app.company}</div>
                      <div className="cell-sub">{app.role}</div>
                      {app.location && <div className="kanban-loc">{app.location}</div>}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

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

      {modalOpen && (
        <div className="modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h3>{editingId ? 'Modifier la candidature' : 'Nouvelle candidature'}</h3>
              <button type="button" className="icon-btn" onClick={() => setModalOpen(false)}>
                <X size={16} />
              </button>
            </div>

            <form className="modal-form" onSubmit={handleSave}>
              <div className="form-grid-2">
                <label className="field-label">
                  <span>Entreprise *</span>
                  <input
                    className="field-input"
                    required
                    value={form.company || ''}
                    onChange={(e) => setForm({ ...form, company: e.target.value })}
                  />
                </label>
                <label className="field-label">
                  <span>Poste *</span>
                  <input
                    className="field-input"
                    required
                    value={form.role || ''}
                    onChange={(e) => setForm({ ...form, role: e.target.value })}
                  />
                </label>
              </div>

              <div className="form-grid-3">
                <label className="field-label">
                  <span>Type</span>
                  <select
                    className="field-select"
                    value={form.category || 'alternance'}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value as ApplicationCategory })
                    }
                  >
                    <option value="alternance">Alternance</option>
                    <option value="stage">Stage</option>
                    <option value="job_etudiant">Job étudiant</option>
                    <option value="cdi_cdd">CDI / CDD</option>
                  </select>
                </label>

                <label className="field-label">
                  <span>Statut</span>
                  <select
                    className="field-select"
                    value={form.status || 'postule'}
                    onChange={(e) =>
                      setForm({ ...form, status: e.target.value as ApplicationStatus })
                    }
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {STATUS_LABELS[s]}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="field-label">
                  <span>Priorité</span>
                  <select
                    className="field-select"
                    value={form.priority || 'normale'}
                    onChange={(e) =>
                      setForm({ ...form, priority: e.target.value as ApplicationPriority })
                    }
                  >
                    {(['haute', 'normale', 'basse'] as ApplicationPriority[]).map((p) => (
                      <option key={p} value={p}>
                        {PRIORITY_LABELS[p]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="form-grid-3">
                <label className="field-label">
                  <span>Lieu</span>
                  <input
                    className="field-input"
                    value={form.location || ''}
                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                    placeholder="Lille, Paris..."
                  />
                </label>
                <label className="field-label">
                  <span>Rémunération</span>
                  <input
                    className="field-input"
                    value={form.salary || ''}
                    onChange={(e) => setForm({ ...form, salary: e.target.value })}
                    placeholder="1 200 €/mois"
                  />
                </label>
                <label className="field-label">
                  <span>Rythme</span>
                  <input
                    className="field-input"
                    value={form.rhythm || ''}
                    onChange={(e) => setForm({ ...form, rhythm: e.target.value })}
                    placeholder="3 sem. / 1 sem."
                  />
                </label>
              </div>

              <div className="form-grid-3">
                <label className="field-label">
                  <span>Date candidature</span>
                  <input
                    type="date"
                    className="field-input"
                    value={form.applied_at || ''}
                    onChange={(e) => setForm({ ...form, applied_at: e.target.value || null })}
                  />
                </label>
                <label className="field-label">
                  <span>Date relance</span>
                  <input
                    type="date"
                    className="field-input"
                    value={form.next_followup_at || ''}
                    onChange={(e) => setForm({ ...form, next_followup_at: e.target.value || null })}
                  />
                </label>
                <label className="field-label">
                  <span>Mode</span>
                  <input
                    className="field-input"
                    value={form.work_mode || ''}
                    onChange={(e) => setForm({ ...form, work_mode: e.target.value })}
                    placeholder="Hybride, Présentiel..."
                  />
                </label>
              </div>

              <div className="form-grid-2">
                <label className="field-label">
                  <span>CV utilisé</span>
                  <select
                    className="field-select"
                    value={form.cv_id || ''}
                    onChange={(e) => setForm({ ...form, cv_id: e.target.value || null })}
                  >
                    <option value="">Aucun</option>
                    {cvs.map((cv) => (
                      <option key={cv.id} value={cv.id}>
                        {cv.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field-label">
                  <span>Lettre de motivation</span>
                  <select
                    className="field-select"
                    value={form.letter_id || ''}
                    onChange={(e) => setForm({ ...form, letter_id: e.target.value || null })}
                  >
                    <option value="">Aucune</option>
                    {letters.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="field-label">
                <span>Lien de l’offre</span>
                <input
                  type="url"
                  className="field-input"
                  value={form.url || ''}
                  onChange={(e) => setForm({ ...form, url: e.target.value })}
                  placeholder="https://..."
                />
              </label>

              <label className="field-label">
                <span>Texte de l’offre</span>
                <textarea
                  className="field-textarea"
                  rows={3}
                  value={form.offer_text || ''}
                  onChange={(e) => setForm({ ...form, offer_text: e.target.value })}
                />
              </label>

              <label className="field-label">
                <span>Notes</span>
                <textarea
                  className="field-textarea"
                  rows={2}
                  value={form.notes || ''}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                />
              </label>

              {error && <div className="alert-error">{error}</div>}

              <div className="modal-foot">
                <button type="button" className="btn-secondary" onClick={() => setModalOpen(false)}>
                  Annuler
                </button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? 'Enregistrement...' : editingId ? 'Mettre à jour' : 'Ajouter'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
