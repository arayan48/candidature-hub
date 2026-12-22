import React, { useEffect, useState } from 'react';
import {
  Bell,
  Calendar,
  Download,
  ExternalLink,
  Gauge,
  Plus,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { api } from '../api';
import {
  type Application,
  CATEGORY_LABELS,
  type ChecklistItem,
  INTERVIEW_TYPE_LABELS,
  type Interview,
  PRIORITY_LABELS,
  STATUS_LABELS,
} from '../types';

interface ApplicationDrawerProps {
  applicationId: string | null;
  onClose: () => void;
  onRefresh: () => Promise<void>;
  onOpenInAts: (app: Application) => void;
  onEdit: (app: Application) => void;
}

function formatParis(iso: string): string {
  return new Intl.DateTimeFormat('fr-FR', {
    timeZone: 'Europe/Paris',
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(iso));
}

export const ApplicationDrawer: React.FC<ApplicationDrawerProps> = ({
  applicationId,
  onClose,
  onRefresh,
  onOpenInAts,
  onEdit,
}) => {
  const [app, setApp] = useState<Application | null>(null);
  const [loading, setLoading] = useState(false);

  const [contactOpen, setContactOpen] = useState(false);
  const [cName, setCName] = useState('');
  const [cRole, setCRole] = useState('');
  const [cEmail, setCEmail] = useState('');
  const [cPhone, setCPhone] = useState('');

  const [interviewOpen, setInterviewOpen] = useState(false);
  const [iTitle, setITitle] = useState('Entretien RH');
  const [iType, setIType] = useState<Interview['interview_type']>('rh');
  const [iDate, setIDate] = useState('');
  const [iDuration, setIDuration] = useState(45);
  const [iLocation, setILocation] = useState('');

  const loadDetail = async (id: string) => {
    setLoading(true);
    try {
      const detail = await api.applications.get(id);
      setApp(detail);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (applicationId) {
      void loadDetail(applicationId);
    } else {
      setApp(null);
    }
  }, [applicationId]);

  if (!applicationId) return null;

  const toggleChecklist = async (itemId: string) => {
    if (!app) return;
    const next: ChecklistItem[] = app.checklist.map((c) =>
      c.id === itemId ? { ...c, done: !c.done } : c
    );
    setApp({ ...app, checklist: next });
    await api.applications.update(app.id, { checklist: next });
    await onRefresh();
  };

  const handleFollowup = async () => {
    if (!app) return;
    await api.applications.markFollowup(app.id);
    await loadDetail(app.id);
    await onRefresh();
  };

  const handleAddContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!app || !cName.trim()) return;
    await api.applications.addContact(app.id, {
      name: cName,
      role: cRole,
      email: cEmail,
      phone: cPhone,
    });
    setCName('');
    setCRole('');
    setCEmail('');
    setCPhone('');
    setContactOpen(false);
    await loadDetail(app.id);
    await onRefresh();
  };

  const handleAddInterview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!app || !iDate) return;
    await api.interviews.create({
      application_id: app.id,
      title: iTitle,
      interview_type: iType,
      scheduled_at: new Date(iDate).toISOString(),
      duration_min: iDuration,
      location_or_link: iLocation,
    });
    setInterviewOpen(false);
    setILocation('');
    await loadDetail(app.id);
    await onRefresh();
  };

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside className="drawer-panel" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-head">
          <div>
            <h3>{app?.company || 'Chargement...'}</h3>
            {app && <div className="cell-sub">{app.role}</div>}
          </div>
          <div className="row-actions">
            {app && (
              <>
                <button type="button" className="btn-secondary btn-sm" onClick={() => onOpenInAts(app)}>
                  <Gauge size={13} />
                  ATS
                </button>
                <button type="button" className="btn-secondary btn-sm" onClick={() => onEdit(app)}>
                  Modifier
                </button>
              </>
            )}
            <button type="button" className="icon-btn" onClick={onClose} aria-label="Fermer">
              <X size={16} />
            </button>
          </div>
        </div>

        {loading || !app ? (
          <div className="empty-state-sm">Chargement...</div>
        ) : (
          <div className="drawer-body">
            <div className="drawer-meta-grid">
              <div>
                <span className="meta-k">Type</span>
                <span className={`cat-badge cat-${app.category}`}>
                  {CATEGORY_LABELS[app.category]}
                </span>
              </div>
              <div>
                <span className="meta-k">Statut</span>
                <span className={`status-pill status-${app.status}`}>
                  {STATUS_LABELS[app.status]}
                </span>
              </div>
              <div>
                <span className="meta-k">Priorité</span>
                <span>{PRIORITY_LABELS[app.priority]}</span>
              </div>
              <div>
                <span className="meta-k">Score ATS</span>
                <span className="cell-mono">{app.ats_score !== null ? `${app.ats_score}/100` : '—'}</span>
              </div>
              {app.location && (
                <div>
                  <span className="meta-k">Lieu</span>
                  <span>
                    {app.location}
                    {app.work_mode ? ` (${app.work_mode})` : ''}
                  </span>
                </div>
              )}
              {app.salary && (
                <div>
                  <span className="meta-k">Rémunération</span>
                  <span>{app.salary}</span>
                </div>
              )}
              {app.rhythm && (
                <div>
                  <span className="meta-k">Rythme</span>
                  <span>{app.rhythm}</span>
                </div>
              )}
              <div>
                <span className="meta-k">Prochaine relance</span>
                <span className="cell-mono">{app.next_followup_at || '—'}</span>
              </div>
            </div>

            <div className="drawer-actions-row">
              <button type="button" className="btn-secondary btn-sm" onClick={handleFollowup}>
                <Bell size={13} />
                Marquer relancé ({app.followup_count})
              </button>
              {app.url && (
                <a href={app.url} target="_blank" rel="noreferrer" className="btn-secondary btn-sm">
                  <ExternalLink size={13} />
                  Voir l’offre
                </a>
              )}
            </div>

            <section className="drawer-section">
              <div className="drawer-section-head">
                <h4>Préparation</h4>
                <span className="text-muted">
                  {app.checklist.filter((c) => c.done).length}/{app.checklist.length}
                </span>
              </div>
              <div className="checklist-stack">
                {app.checklist.map((item) => (
                  <label key={item.id} className={`check-row ${item.done ? 'done' : ''}`}>
                    <input
                      type="checkbox"
                      checked={item.done}
                      onChange={() => void toggleChecklist(item.id)}
                    />
                    <span>{item.label}</span>
                  </label>
                ))}
              </div>
            </section>

            <section className="drawer-section">
              <div className="drawer-section-head">
                <h4>Entretiens ({app.interviews?.length || 0})</h4>
                <button
                  type="button"
                  className="btn-secondary btn-sm"
                  onClick={() => setInterviewOpen((v) => !v)}
                >
                  <Calendar size={13} />
                  Planifier
                </button>
              </div>

              {interviewOpen && (
                <form className="inline-form" onSubmit={handleAddInterview}>
                  <div className="form-grid-2">
                    <input
                      className="field-input"
                      value={iTitle}
                      onChange={(e) => setITitle(e.target.value)}
                      placeholder="Intitulé"
                      required
                    />
                    <select
                      className="field-select"
                      value={iType}
                      onChange={(e) => setIType(e.target.value as Interview['interview_type'])}
                    >
                      <option value="rh">RH</option>
                      <option value="technique">Technique</option>
                      <option value="manager">Manager</option>
                      <option value="test">Test</option>
                      <option value="autre">Autre</option>
                    </select>
                  </div>
                  <div className="form-grid-2">
                    <input
                      type="datetime-local"
                      className="field-input"
                      value={iDate}
                      onChange={(e) => setIDate(e.target.value)}
                      required
                    />
                    <input
                      type="number"
                      className="field-input"
                      value={iDuration}
                      onChange={(e) => setIDuration(Number(e.target.value))}
                      min={15}
                      max={240}
                      placeholder="Durée (min)"
                    />
                  </div>
                  <input
                    className="field-input"
                    value={iLocation}
                    onChange={(e) => setILocation(e.target.value)}
                    placeholder="Lien visio ou adresse"
                  />
                  <button type="submit" className="btn-primary btn-sm">
                    Enregistrer
                  </button>
                </form>
              )}

              {(app.interviews?.length || 0) === 0 ? (
                <div className="text-muted">Aucun entretien planifié.</div>
              ) : (
                <div className="mini-list">
                  {app.interviews!.map((iv) => (
                    <div key={iv.id} className="mini-item">
                      <div>
                        <div className="cell-company">
                          {iv.title} · {INTERVIEW_TYPE_LABELS[iv.interview_type]}
                        </div>
                        <div className="cell-sub">
                          {formatParis(iv.scheduled_at)} ({iv.duration_min} min)
                          {iv.location_or_link ? ` · ${iv.location_or_link}` : ''}
                        </div>
                      </div>
                      <a
                        href={`/api/interviews/${iv.id}/ics`}
                        className="icon-btn"
                        title="Ajouter au calendrier (.ics)"
                      >
                        <Download size={14} />
                      </a>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="drawer-section">
              <div className="drawer-section-head">
                <h4>Contacts ({app.contacts?.length || 0})</h4>
                <button
                  type="button"
                  className="btn-secondary btn-sm"
                  onClick={() => setContactOpen((v) => !v)}
                >
                  <UserPlus size={13} />
                  Ajouter
                </button>
              </div>

              {contactOpen && (
                <form className="inline-form" onSubmit={handleAddContact}>
                  <div className="form-grid-2">
                    <input
                      className="field-input"
                      value={cName}
                      onChange={(e) => setCName(e.target.value)}
                      placeholder="Nom"
                      required
                    />
                    <input
                      className="field-input"
                      value={cRole}
                      onChange={(e) => setCRole(e.target.value)}
                      placeholder="Rôle (RH, Lead...)"
                    />
                  </div>
                  <div className="form-grid-2">
                    <input
                      type="email"
                      className="field-input"
                      value={cEmail}
                      onChange={(e) => setCEmail(e.target.value)}
                      placeholder="E-mail"
                    />
                    <input
                      className="field-input"
                      value={cPhone}
                      onChange={(e) => setCPhone(e.target.value)}
                      placeholder="Téléphone"
                    />
                  </div>
                  <button type="submit" className="btn-primary btn-sm">
                    <Plus size={13} />
                    Ajouter le contact
                  </button>
                </form>
              )}

              {(app.contacts?.length || 0) === 0 ? (
                <div className="text-muted">Aucun contact enregistré.</div>
              ) : (
                <div className="mini-list">
                  {app.contacts!.map((ct) => (
                    <div key={ct.id} className="mini-item">
                      <div>
                        <div className="cell-company">
                          {ct.name}
                          {ct.role ? ` · ${ct.role}` : ''}
                        </div>
                        <div className="cell-sub">
                          {[ct.email, ct.phone].filter(Boolean).join(' · ') || '—'}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="icon-btn icon-btn-danger"
                        onClick={async () => {
                          await api.applications.deleteContact(app.id, ct.id);
                          await loadDetail(app.id);
                        }}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {app.notes && (
              <section className="drawer-section">
                <h4>Notes</h4>
                <p className="drawer-notes">{app.notes}</p>
              </section>
            )}

            <section className="drawer-section">
              <h4>Historique</h4>
              <div className="timeline-list">
                {(app.timeline || []).map((ev) => (
                  <div key={ev.id} className="timeline-item">
                    <span className="timeline-dot" />
                    <div>
                      <div className="timeline-label">{ev.label}</div>
                      <div className="cell-sub">{formatParis(ev.created_at)}</div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}
      </aside>
    </div>
  );
};
