import React, { useMemo, useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Gauge,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { api } from '../api';
import {
  type Application,
  type ApplicationCategory,
  type ApplicationStatus,
  CATEGORY_LABELS,
  type DashboardStats,
  type SavedCv,
  STATUS_LABELS,
} from '../types';

interface DashboardViewProps {
  applications: Application[];
  stats: DashboardStats | null;
  cvs: SavedCv[];
  onRefresh: () => Promise<void>;
  onOpenInAts: (app: Application) => void;
}

const CATEGORIES: { id: '' | ApplicationCategory; label: string }[] = [
  { id: '', label: 'Tout' },
  { id: 'alternance', label: 'Alternance' },
  { id: 'stage', label: 'Stage' },
  { id: 'job_etudiant', label: 'Job étudiant' },
];

const STATUSES: ApplicationStatus[] = [
  'a_postuler',
  'postule',
  'entretien',
  'positif',
  'negatif',
  'sans_reponse',
];

function emptyForm(): Partial<Application> {
  return {
    company: '',
    role: '',
    category: 'alternance',
    status: 'postule',
    location: '',
    work_mode: '',
    url: '',
    applied_at: new Date().toISOString().slice(0, 10),
    response_at: null,
    cv_id: null,
    ats_score: null,
    offer_text: '',
    notes: '',
  };
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  applications,
  stats,
  cvs,
  onRefresh,
  onOpenInAts,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<'' | ApplicationCategory>('');
  const [statusFilter, setStatusFilter] = useState<'' | ApplicationStatus>('');
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Partial<Application>>(emptyForm());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
        applied_at: form.applied_at || null,
        response_at: form.response_at || null,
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
      setError(err instanceof Error ? err.message : 'Impossible de sauvegarder');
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
    await onRefresh();
  };

  return (
    <div className="hub-container">
      <div className="page-head">
        <div>
          <h2 className="page-title">Tableau de candidatures</h2>
          <p className="page-subtitle">
            Suivi unifié pour tes recherches d’alternance, de stage et de job étudiant.
          </p>
        </div>
        <button type="button" className="btn-primary" onClick={openCreate}>
          <Plus size={15} />
          Nouvelle candidature
        </button>
      </div>

      {stats && (
        <div className="kpi-grid">
          <div className="kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">Total offres</span>
              <Briefcase size={15} className="kpi-icon" />
            </div>
            <div className="kpi-value">{stats.total}</div>
            <div className="kpi-meta">
              {stats.byCategory.alternance} alt. · {stats.byCategory.stage} stages · {stats.byCategory.job_etudiant} jobs
            </div>
          </div>

          <div className="kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">En attente</span>
              <Clock size={15} className="kpi-icon" />
            </div>
            <div className="kpi-value">{stats.byStatus.postule}</div>
            <div className="kpi-meta">{stats.byStatus.a_postuler} à postuler</div>
          </div>

          <div className="kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">Entretiens</span>
              <Gauge size={15} className="kpi-icon kpi-accent" />
            </div>
            <div className="kpi-value">{stats.byStatus.entretien}</div>
            <div className="kpi-meta">Taux de réponse : {stats.responseRate}%</div>
          </div>

          <div className="kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">Positives</span>
              <CheckCircle2 size={15} className="kpi-icon kpi-good" />
            </div>
            <div className="kpi-value kpi-val-good">{stats.byStatus.positif}</div>
            <div className="kpi-meta">Offres acceptées / retenues</div>
          </div>

          <div className="kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">Négatives</span>
              <XCircle size={15} className="kpi-icon kpi-bad" />
            </div>
            <div className="kpi-value kpi-val-bad">{stats.byStatus.negatif}</div>
            <div className="kpi-meta">{stats.byStatus.sans_reponse} sans réponse</div>
          </div>
        </div>
      )}

      <div className="toolbar">
        <div className="pill-group" role="tablist" aria-label="Filtrer par type">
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

        <div className="toolbar-right">
          <select
            className="field-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as '' | ApplicationStatus)}
            aria-label="Filtrer par statut"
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
              placeholder="Rechercher entreprise, poste, ville..."
            />
          </div>
        </div>
      </div>

      <div className="table-card">
        {filtered.length === 0 ? (
          <div className="empty-state">
            <Briefcase size={28} />
            <p>Aucune candidature ne correspond à ces filtres.</p>
            <button type="button" className="btn-secondary" onClick={openCreate}>
              <Plus size={14} />
              Ajouter ma première candidature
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
                  <th>Date</th>
                  <th>CV utilisé</th>
                  <th>ATS</th>
                  <th className="col-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((app) => (
                  <tr key={app.id}>
                    <td>
                      <div className="cell-primary">
                        <span className="cell-company">{app.company}</span>
                        {app.url && (
                          <a
                            href={app.url}
                            target="_blank"
                            rel="noreferrer"
                            className="icon-link"
                            title="Ouvrir l'offre"
                          >
                            <ExternalLink size={13} />
                          </a>
                        )}
                      </div>
                      <div className="cell-sub">
                        {app.role}
                        {app.location ? ` · ${app.location}` : ''}
                        {app.work_mode ? ` (${app.work_mode})` : ''}
                      </div>
                    </td>
                    <td>
                      <span className={`cat-badge cat-${app.category}`}>
                        {CATEGORY_LABELS[app.category]}
                      </span>
                    </td>
                    <td>
                      <select
                        className={`status-select status-${app.status}`}
                        value={app.status}
                        onChange={(e) =>
                          handleQuickStatus(app, e.target.value as ApplicationStatus)
                        }
                        aria-label={`Statut pour ${app.company}`}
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
                      {app.response_at && (
                        <div className="cell-sub">Rép. {app.response_at}</div>
                      )}
                    </td>
                    <td>
                      {app.cv_name ? (
                        <span className="cv-chip">
                          <FileText size={12} />
                          {app.cv_name}
                        </span>
                      ) : (
                        <span className="text-muted">Aucun</span>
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
                    <td className="col-actions">
                      <div className="row-actions">
                        <button
                          type="button"
                          className="icon-btn"
                          title="Analyser dans l'ATS"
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
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalOpen && (
        <div className="modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h3>{editingId ? 'Modifier la candidature' : 'Nouvelle candidature'}</h3>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setModalOpen(false)}
                aria-label="Fermer"
              >
                <X size={16} />
              </button>
            </div>

            <form className="modal-form" onSubmit={handleSave}>
              <div className="form-grid-2">
                <label className="field-label">
                  <span>Entreprise *</span>
                  <input
                    type="text"
                    className="field-input"
                    required
                    value={form.company || ''}
                    onChange={(e) => setForm({ ...form, company: e.target.value })}
                    placeholder="Ex : Decathlon Digital"
                  />
                </label>

                <label className="field-label">
                  <span>Poste *</span>
                  <input
                    type="text"
                    className="field-input"
                    required
                    value={form.role || ''}
                    onChange={(e) => setForm({ ...form, role: e.target.value })}
                    placeholder="Ex : Développeur Full-Stack"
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
                  <span>Date candidature</span>
                  <input
                    type="date"
                    className="field-input"
                    value={form.applied_at || ''}
                    onChange={(e) => setForm({ ...form, applied_at: e.target.value || null })}
                  />
                </label>
              </div>

              <div className="form-grid-3">
                <label className="field-label">
                  <span>Ville / Lieu</span>
                  <input
                    type="text"
                    className="field-input"
                    value={form.location || ''}
                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                    placeholder="Lille, Paris..."
                  />
                </label>

                <label className="field-label">
                  <span>Mode</span>
                  <input
                    type="text"
                    className="field-input"
                    value={form.work_mode || ''}
                    onChange={(e) => setForm({ ...form, work_mode: e.target.value })}
                    placeholder="Hybride, Présentiel..."
                  />
                </label>

                <label className="field-label">
                  <span>CV associé</span>
                  <select
                    className="field-select"
                    value={form.cv_id || ''}
                    onChange={(e) => setForm({ ...form, cv_id: e.target.value || null })}
                  >
                    <option value="">Aucun CV sélectionné</option>
                    {cvs.map((cv) => (
                      <option key={cv.id} value={cv.id}>
                        {cv.name}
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
                <span>Texte de l’offre (optionnel, utilisé par l’analyseur ATS)</span>
                <textarea
                  className="field-textarea"
                  rows={4}
                  value={form.offer_text || ''}
                  onChange={(e) => setForm({ ...form, offer_text: e.target.value })}
                  placeholder="Colle ici la description de l'offre pour calculer le score ATS en un clic."
                />
              </label>

              <label className="field-label">
                <span>Notes personnelles</span>
                <textarea
                  className="field-textarea"
                  rows={2}
                  value={form.notes || ''}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Contact RH, relance prévue, retour d'entretien..."
                />
              </label>

              {error && <div className="alert-error">{error}</div>}

              <div className="modal-foot">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setModalOpen(false)}
                >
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
