import React, { useMemo, useState } from 'react';
import { Bell, Calendar, Check, Copy, Download, Mail, Plus, Trash2 } from 'lucide-react';
import { api } from '../api';
import {
  type Application,
  CATEGORY_LABELS,
  EMAIL_TEMPLATES,
  formatParisDate,
  INTERVIEW_TYPE_LABELS,
  type Interview,
  type UserProfile,
} from '../types';
import { Button, Field, inputClass, PageHeader, selectClass, selectSmClass } from '../components/ui';

interface AgendaPageProps {
  applications: Application[];
  interviews: Interview[];
  user: UserProfile;
  onRefresh: () => Promise<void>;
}

type Section = 'followups' | 'interviews' | 'templates';

export const AgendaPage: React.FC<AgendaPageProps> = ({
  applications,
  interviews,
  user,
  onRefresh,
}) => {
  const [section, setSection] = useState<Section>('followups');
  const [selectedAppId, setSelectedAppId] = useState(applications[0]?.id || '');
  const [selectedTplId, setSelectedTplId] = useState(EMAIL_TEMPLATES[0].id);
  const [copied, setCopied] = useState(false);

  const [newOpen, setNewOpen] = useState(false);
  const [iAppId, setIAppId] = useState(applications[0]?.id || '');
  const [iTitle, setITitle] = useState('Entretien RH');
  const [iType, setIType] = useState<Interview['interview_type']>('rh');
  const [iDate, setIDate] = useState('');
  const [iDuration, setIDuration] = useState(45);
  const [iLoc, setILoc] = useState('');

  const today = new Date().toISOString().slice(0, 10);

  const followups = useMemo(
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

  const renderTpl = (raw: string) =>
    raw
      .replace(/\{\{entreprise\}\}/g, activeApp?.company || '[Entreprise]')
      .replace(/\{\{poste\}\}/g, activeApp?.role || '[Poste]')
      .replace(/\{\{type\}\}/g, activeApp ? CATEGORY_LABELS[activeApp.category].toLowerCase() : 'alternance')
      .replace(/\{\{nom\}\}/g, user.name);

  const subject = renderTpl(activeTpl.subject);
  const body = renderTpl(activeTpl.body);

  const nav: { id: Section; label: string; icon: React.ReactNode; count?: number }[] = [
    { id: 'followups', label: 'Relances', icon: <Bell size={14} />, count: followups.length },
    { id: 'interviews', label: 'Entretiens', icon: <Calendar size={14} />, count: interviews.length },
    { id: 'templates', label: 'Modèles d’e-mails', icon: <Mail size={14} /> },
  ];

  const createInterview = async (e: React.FormEvent) => {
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
    <div className="flex flex-col min-h-full">
      <PageHeader
        title="Agenda"
        right={
          section === 'interviews' && applications.length > 0 ? (
            <Button variant="primary" size="sm" onClick={() => setNewOpen((v) => !v)}>
              <Plus size={14} />
              Planifier
            </Button>
          ) : null
        }
      />

      <div className="flex-1 flex flex-col lg:flex-row">
        <aside className="w-full lg:w-52 shrink-0 border-b lg:border-b-0 lg:border-r border-zinc-200 p-3 dark:border-zinc-800">
          <nav className="flex lg:flex-col gap-1 overflow-x-auto">
            {nav.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`flex items-center justify-between gap-2 rounded-md px-2.5 py-2 text-[13px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  section === item.id
                    ? 'bg-zinc-100 text-zinc-950 dark:bg-zinc-800 dark:text-zinc-50'
                    : 'text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-100'
                }`}
              >
                <span className="flex items-center gap-2">
                  {item.icon}
                  {item.label}
                </span>
                {item.count !== undefined && (
                  <span className="font-mono text-[11px] text-zinc-400">{item.count}</span>
                )}
              </button>
            ))}
          </nav>
        </aside>

        <div className="flex-1 p-6 max-w-4xl">
          {section === 'followups' && (
            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Relances à faire ({followups.length})
              </h2>
              {followups.length === 0 ? (
                <p className="text-xs text-zinc-500">Aucune relance en retard.</p>
              ) : (
                <div className="divide-y divide-zinc-200 rounded-lg border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-950">
                  {followups.map((app) => (
                    <div key={app.id} className="flex items-center justify-between gap-4 px-4 py-3">
                      <div className="min-w-0">
                        <div className="text-[13px] font-medium text-zinc-900 dark:text-zinc-100">
                          {app.company}
                        </div>
                        <div className="text-xs text-zinc-500 truncate">
                          {app.role} · Prévue le {app.next_followup_at}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          size="sm"
                          onClick={() => {
                            setSelectedAppId(app.id);
                            setSelectedTplId('relance_j7');
                            setSection('templates');
                          }}
                        >
                          Modèle
                        </Button>
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={async () => {
                            await api.applications.markFollowup(app.id);
                            await onRefresh();
                          }}
                        >
                          Fait
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {section === 'interviews' && (
            <div className="space-y-4">
              {newOpen && (
                <form
                  onSubmit={createInterview}
                  className="space-y-3 rounded-lg border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <Field label="Candidature">
                      <select className={selectClass} value={iAppId} onChange={(e) => setIAppId(e.target.value)} required>
                        {applications.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.company} — {a.role}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Intitulé">
                      <input className={inputClass} value={iTitle} onChange={(e) => setITitle(e.target.value)} required />
                    </Field>
                    <Field label="Type">
                      <select className={selectClass} value={iType} onChange={(e) => setIType(e.target.value as Interview['interview_type'])}>
                        <option value="rh">RH</option>
                        <option value="technique">Technique</option>
                        <option value="manager">Manager</option>
                        <option value="test">Test</option>
                        <option value="autre">Autre</option>
                      </select>
                    </Field>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <Field label="Date & heure">
                      <input type="datetime-local" className={inputClass} value={iDate} onChange={(e) => setIDate(e.target.value)} required />
                    </Field>
                    <Field label="Durée (min)">
                      <input type="number" className={inputClass} value={iDuration} onChange={(e) => setIDuration(Number(e.target.value))} min={15} max={240} />
                    </Field>
                    <Field label="Lien visio / Lieu">
                      <input className={inputClass} value={iLoc} onChange={(e) => setILoc(e.target.value)} />
                    </Field>
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button size="sm" onClick={() => setNewOpen(false)}>Annuler</Button>
                    <Button type="submit" size="sm" variant="primary">Enregistrer</Button>
                  </div>
                </form>
              )}

              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Entretiens ({interviews.length})
              </h2>

              {interviews.length === 0 ? (
                <p className="text-xs text-zinc-500">Aucun entretien planifié.</p>
              ) : (
                <div className="divide-y divide-zinc-200 rounded-lg border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-950">
                  {interviews.map((iv) => (
                    <div key={iv.id} className="flex items-center justify-between gap-4 px-4 py-3">
                      <div className="min-w-0">
                        <div className="text-[13px] font-medium text-zinc-900 dark:text-zinc-100">
                          {iv.company} — {iv.title}
                        </div>
                        <div className="text-xs text-zinc-500">
                          {formatParisDate(iv.scheduled_at)} · {INTERVIEW_TYPE_LABELS[iv.interview_type]} ({iv.duration_min} min)
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <a
                          href={`/api/interviews/${iv.id}/ics`}
                          title="Exporter .ics"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                        >
                          <Download size={14} />
                        </a>
                        <button
                          type="button"
                          title={iv.completed ? 'Rouvrir' : 'Terminé'}
                          onClick={async () => {
                            await api.interviews.update(iv.id, { completed: !iv.completed });
                            await onRefresh();
                          }}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                        >
                          <Check size={14} />
                        </button>
                        <button
                          type="button"
                          title="Supprimer"
                          onClick={async () => {
                            await api.interviews.delete(iv.id);
                            await onRefresh();
                          }}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-zinc-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/15 cursor-pointer"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {section === 'templates' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  Modèles d’e-mails
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    className={selectSmClass}
                    value={selectedTplId}
                    onChange={(e) => setSelectedTplId(e.target.value)}
                  >
                    {EMAIL_TEMPLATES.map((t) => (
                      <option key={t.id} value={t.id}>{t.title}</option>
                    ))}
                  </select>
                  {applications.length > 0 && (
                    <select
                      className={`${selectSmClass} max-w-56`}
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
                  <Button
                    size="sm"
                    onClick={async () => {
                      await navigator.clipboard.writeText(`Objet : ${subject}\n\n${body}`);
                      setCopied(true);
                      window.setTimeout(() => setCopied(false), 2000);
                    }}
                  >
                    {copied ? <Check size={13} /> : <Copy size={13} />}
                    {copied ? 'Copié' : 'Copier'}
                  </Button>
                </div>
              </div>

              <div className="rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
                <div className="border-b border-zinc-200 px-4 py-2.5 text-[13px] font-medium text-zinc-900 dark:border-zinc-800 dark:text-zinc-100">
                  Objet : {subject}
                </div>
                <pre className="whitespace-pre-wrap p-4 font-sans text-[13px] leading-relaxed text-zinc-700 dark:text-zinc-300">
                  {body}
                </pre>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
