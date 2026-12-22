import React, { useMemo, useState } from 'react';
import { Bell, Calendar, Check, Copy, Download, Mail, Plus, Trash2 } from 'lucide-react';
import { api } from '../api';
import {
  type Application,
  CATEGORY_LABELS,
  EMAIL_TEMPLATES,
  INTERVIEW_TYPE_LABELS,
  type Interview,
  type UserProfile,
} from '../types';

interface AgendaViewProps {
  applications: Application[];
  interviews: Interview[];
  user: UserProfile;
  onRefresh: () => Promise<void>;
}

function formatParis(iso: string): string {
  return new Intl.DateTimeFormat('fr-FR', {
    timeZone: 'Europe/Paris',
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(iso));
}

export const AgendaView: React.FC<AgendaViewProps> = ({
  applications,
  interviews,
  user,
  onRefresh,
}) => {
  const [selectedAppId, setSelectedAppId] = useState<string>(applications[0]?.id || '');
  const [selectedTplId, setSelectedTplId] = useState<string>(EMAIL_TEMPLATES[0].id);
  const [copied, setCopied] = useState(false);

  const [newOpen, setNewOpen] = useState(false);
  const [iAppId, setIAppId] = useState(applications[0]?.id || '');
  const [iTitle, setITitle] = useState('Entretien RH');
  const [iType, setIType] = useState<Interview['interview_type']>('rh');
  const [iDate, setIDate] = useState('');
  const [iDuration, setIDuration] = useState(45);
  const [iLoc, setILoc] = useState('');

  const today = new Date().toISOString().slice(0, 10);

  const followupsDue = useMemo(
    () =>
      applications
        .filter(
          (a) =>
            ['postule', 'relance'].includes(a.status) &&
            a.next_followup_at &&
            a.next_followup_at <= today
        )
        .sort((a, b) => (a.next_followup_at || '').localeCompare(b.next_followup_at || '')),
    [applications, today]
  );

  const activeApp = applications.find((a) => a.id === selectedAppId) || applications[0];
  const activeTpl = EMAIL_TEMPLATES.find((t) => t.id === selectedTplId) || EMAIL_TEMPLATES[0];

  const renderTemplate = (raw: string) =>
    raw
      .replace(/\{\{entreprise\}\}/g, activeApp?.company || '[Entreprise]')
      .replace(/\{\{poste\}\}/g, activeApp?.role || '[Poste]')
      .replace(/\{\{type\}\}/g, activeApp ? CATEGORY_LABELS[activeApp.category].toLowerCase() : 'alternance')
      .replace(/\{\{nom\}\}/g, user.name);

  const renderedSubject = renderTemplate(activeTpl.subject);
  const renderedBody = renderTemplate(activeTpl.body);

  const handleCopyMail = async () => {
    await navigator.clipboard.writeText(`Objet : ${renderedSubject}\n\n${renderedBody}`);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const handleCreateInterview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!iAppId || !iDate) return;
    await api.interviews.create({
      application_id: iAppId,
      title: iTitle,
      interview_type: iType,
      scheduled_at: new Date(iDate).toISOString(),
      duration_min: iDuration,
      location_or_link: iLoc,
    });
    setNewOpen(false);
    setILoc('');
    await onRefresh();
  };

  return (
    <div className="hub-container">
      <div className="page-head">
        <h2 className="page-title">Agenda & Relances</h2>
        {applications.length > 0 && (
          <button type="button" className="btn-primary" onClick={() => setNewOpen((v) => !v)}>
            <Plus size={14} />
            Planifier un entretien
          </button>
        )}
      </div>

      {newOpen && (
        <section className="panel-card section-bottom">
          <form className="modal-form" onSubmit={handleCreateInterview}>
            <div className="form-grid-3">
              <label className="field-label">
                <span>Candidature</span>
                <select
                  className="field-select"
                  value={iAppId}
                  onChange={(e) => setIAppId(e.target.value)}
                  required
                >
                  {applications.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.company} — {a.role}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field-label">
                <span>Intitulé</span>
                <input
                  className="field-input"
                  value={iTitle}
                  onChange={(e) => setITitle(e.target.value)}
                  required
                />
              </label>
              <label className="field-label">
                <span>Type</span>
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
              </label>
            </div>
            <div className="form-grid-3">
              <label className="field-label">
                <span>Date & heure</span>
                <input
                  type="datetime-local"
                  className="field-input"
                  value={iDate}
                  onChange={(e) => setIDate(e.target.value)}
                  required
                />
              </label>
              <label className="field-label">
                <span>Durée (min)</span>
                <input
                  type="number"
                  className="field-input"
                  value={iDuration}
                  onChange={(e) => setIDuration(Number(e.target.value))}
                  min={15}
                  max={240}
                />
              </label>
              <label className="field-label">
                <span>Lien visio / Lieu</span>
                <input
                  className="field-input"
                  value={iLoc}
                  onChange={(e) => setILoc(e.target.value)}
                />
              </label>
            </div>
            <div className="modal-foot">
              <button type="button" className="btn-secondary" onClick={() => setNewOpen(false)}>
                Annuler
              </button>
              <button type="submit" className="btn-primary">
                Enregistrer
              </button>
            </div>
          </form>
        </section>
      )}

      <div className="mcp-grid">
        <section className="panel-card">
          <div className="panel-head">
            <Bell size={16} />
            <h3>Relances à faire ({followupsDue.length})</h3>
          </div>
          {followupsDue.length === 0 ? (
            <div className="text-muted">Aucune relance en retard.</div>
          ) : (
            <div className="mini-list">
              {followupsDue.map((app) => (
                <div key={app.id} className="mini-item">
                  <div>
                    <div className="cell-company">{app.company}</div>
                    <div className="cell-sub">
                      {app.role} · Prévue le {app.next_followup_at}
                    </div>
                  </div>
                  <div className="row-actions">
                    <button
                      type="button"
                      className="btn-secondary btn-sm"
                      onClick={() => {
                        setSelectedAppId(app.id);
                        setSelectedTplId('relance_j7');
                      }}
                    >
                      Modèle
                    </button>
                    <button
                      type="button"
                      className="btn-primary btn-sm"
                      onClick={async () => {
                        await api.applications.markFollowup(app.id);
                        await onRefresh();
                      }}
                    >
                      Fait
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="panel-card">
          <div className="panel-head">
            <Calendar size={16} />
            <h3>Entretiens ({interviews.length})</h3>
          </div>
          {interviews.length === 0 ? (
            <div className="text-muted">Aucun entretien planifié.</div>
          ) : (
            <div className="mini-list">
              {interviews.map((iv) => (
                <div key={iv.id} className="mini-item">
                  <div>
                    <div className="cell-company">
                      {iv.company} — {iv.title}
                    </div>
                    <div className="cell-sub">
                      {formatParis(iv.scheduled_at)} · {INTERVIEW_TYPE_LABELS[iv.interview_type]} (
                      {iv.duration_min} min)
                    </div>
                  </div>
                  <div className="row-actions">
                    <a
                      href={`/api/interviews/${iv.id}/ics`}
                      className="icon-btn"
                      title="Exporter .ics"
                    >
                      <Download size={14} />
                    </a>
                    <button
                      type="button"
                      className="icon-btn"
                      title={iv.completed ? 'Rouvrir' : 'Marquer terminé'}
                      onClick={async () => {
                        await api.interviews.update(iv.id, { completed: !iv.completed });
                        await onRefresh();
                      }}
                    >
                      <Check size={14} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn icon-btn-danger"
                      title="Supprimer"
                      onClick={async () => {
                        await api.interviews.delete(iv.id);
                        await onRefresh();
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="panel-card section-gap">
        <div className="panel-head-between">
          <div className="panel-head-inline">
            <Mail size={16} />
            <h3>Modèles d’e-mails</h3>
          </div>
          <div className="toolbar-right">
            <select
              className="field-select field-select-sm"
              value={selectedTplId}
              onChange={(e) => setSelectedTplId(e.target.value)}
            >
              {EMAIL_TEMPLATES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
            {applications.length > 0 && (
              <select
                className="field-select field-select-sm"
                value={selectedAppId}
                onChange={(e) => setSelectedAppId(e.target.value)}
              >
                {applications.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.company} — {a.role}
                  </option>
                ))}
              </select>
            )}
            <button type="button" className="btn-secondary btn-sm" onClick={() => void handleCopyMail()}>
              {copied ? <Check size={13} /> : <Copy size={13} />}
              {copied ? 'Copié' : 'Copier'}
            </button>
          </div>
        </div>

        <div className="mail-preview">
          <div className="mail-subject">Objet : {renderedSubject}</div>
          <pre className="mail-body">{renderedBody}</pre>
        </div>
      </section>
    </div>
  );
};
