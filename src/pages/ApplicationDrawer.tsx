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
  formatParisDate,
  INTERVIEW_TYPE_LABELS,
  type Interview,
  PRIORITY_LABELS,
  STATUS_LABELS,
} from '../types';
import { Button, categoryClass, inputClass, selectClass, statusClass } from '../components/ui';

interface ApplicationDrawerProps {
  applicationId: string | null;
  onClose: () => void;
  onRefresh: () => Promise<void>;
  onOpenInAts: (app: Application) => void;
  onEdit: (app: Application) => void;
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

  const [ivOpen, setIvOpen] = useState(false);
  const [iTitle, setITitle] = useState('Entretien RH');
  const [iType, setIType] = useState<Interview['interview_type']>('rh');
  const [iDate, setIDate] = useState('');
  const [iDuration, setIDuration] = useState(45);
  const [iLoc, setILoc] = useState('');

  const load = async (id: string) => {
    setLoading(true);
    try {
      setApp(await api.applications.get(id));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (applicationId) void load(applicationId);
    else setApp(null);
  }, [applicationId]);

  useEffect(() => {
    if (!applicationId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [applicationId, onClose]);

  if (!applicationId) return null;

  const toggleCheck = async (itemId: string) => {
    if (!app) return;
    const next: ChecklistItem[] = app.checklist.map((c) =>
      c.id === itemId ? { ...c, done: !c.done } : c
    );
    setApp({ ...app, checklist: next });
    await api.applications.update(app.id, { checklist: next });
    await onRefresh();
  };

  const addContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!app || !cName.trim()) return;
    await api.applications.addContact(app.id, { name: cName, role: cRole, email: cEmail, phone: cPhone });
    setCName('');
    setCRole('');
    setCEmail('');
    setCPhone('');
    setContactOpen(false);
    await load(app.id);
  };

  const addInterview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!app || !iDate) return;
    await api.interviews.create({
      application_id: app.id,
      title: iTitle,
      interview_type: iType,
      scheduled_at: new Date(iDate).toISOString(),
      duration_min: iDuration,
      location_or_link: iLoc,
    });
    setIvOpen(false);
    setILoc('');
    await load(app.id);
    await onRefresh();
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 anim-fade" onClick={onClose}>
      <aside
        className="w-full max-w-lg h-full flex flex-col border-l border-zinc-200 bg-white shadow-2xl anim-drawer dark:border-zinc-800 dark:bg-zinc-950"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-zinc-200 px-5 py-4 dark:border-zinc-800">
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold text-zinc-900 dark:text-zinc-100 truncate">
              {app?.company || 'Chargement...'}
            </h2>
            {app && <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">{app.role}</p>}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {app && (
              <>
                <Button size="sm" onClick={() => onOpenInAts(app)}>
                  <Gauge size={13} />
                  ATS
                </Button>
                <Button size="sm" onClick={() => onEdit(app)}>
                  Modifier
                </Button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {loading || !app ? (
          <div className="p-5 space-y-3">
            <div className="h-5 w-40 rounded bg-zinc-200 dark:bg-zinc-800 animate-pulse" />
            <div className="h-24 w-full rounded bg-zinc-100 dark:bg-zinc-900 animate-pulse" />
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-6">
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-[13px]">
              <div>
                <dt className="text-[11px] font-medium text-zinc-500 mb-1">Type</dt>
                <dd>
                  <span className={`inline-flex rounded px-2 py-0.5 text-xs font-medium ${categoryClass(app.category)}`}>
                    {CATEGORY_LABELS[app.category]}
                  </span>
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-medium text-zinc-500 mb-1">Statut</dt>
                <dd>
                  <span className={`inline-flex rounded px-2 py-0.5 text-xs font-medium ${statusClass(app.status)}`}>
                    {STATUS_LABELS[app.status]}
                  </span>
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-medium text-zinc-500 mb-0.5">Priorité</dt>
                <dd className="text-zinc-900 dark:text-zinc-100">{PRIORITY_LABELS[app.priority]}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-medium text-zinc-500 mb-0.5">Score ATS</dt>
                <dd className="font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
                  {app.ats_score !== null ? `${app.ats_score}/100` : '—'}
                </dd>
              </div>
              {app.location && (
                <div>
                  <dt className="text-[11px] font-medium text-zinc-500 mb-0.5">Lieu</dt>
                  <dd className="text-zinc-900 dark:text-zinc-100">
                    {app.location}
                    {app.work_mode ? ` (${app.work_mode})` : ''}
                  </dd>
                </div>
              )}
              {app.salary && (
                <div>
                  <dt className="text-[11px] font-medium text-zinc-500 mb-0.5">Rémunération</dt>
                  <dd className="text-zinc-900 dark:text-zinc-100">{app.salary}</dd>
                </div>
              )}
              {app.rhythm && (
                <div>
                  <dt className="text-[11px] font-medium text-zinc-500 mb-0.5">Rythme</dt>
                  <dd className="text-zinc-900 dark:text-zinc-100">{app.rhythm}</dd>
                </div>
              )}
              <div>
                <dt className="text-[11px] font-medium text-zinc-500 mb-0.5">Prochaine relance</dt>
                <dd className="font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
                  {app.next_followup_at || '—'}
                </dd>
              </div>
            </dl>

            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                onClick={async () => {
                  await api.applications.markFollowup(app.id);
                  await load(app.id);
                  await onRefresh();
                }}
              >
                <Bell size={13} />
                Marquer relancé ({app.followup_count})
              </Button>
              {app.url && (
                <a
                  href={app.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  <ExternalLink size={13} />
                  Ouvrir l’offre
                </a>
              )}
            </div>

            <section className="border-t border-zinc-200 pt-4 dark:border-zinc-800">
              <div className="flex items-center justify-between mb-2.5">
                <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">Préparation</h3>
                <span className="text-xs font-mono tabular-nums text-zinc-500">
                  {app.checklist.filter((c) => c.done).length}/{app.checklist.length}
                </span>
              </div>
              <div className="space-y-1.5">
                {app.checklist.map((item) => (
                  <label
                    key={item.id}
                    className="flex items-center gap-2.5 rounded-md px-1.5 py-1 text-[13px] hover:bg-zinc-50 cursor-pointer dark:hover:bg-zinc-900"
                  >
                    <input
                      type="checkbox"
                      checked={item.done}
                      onChange={() => void toggleCheck(item.id)}
                      className="accent-blue-600"
                    />
                    <span className={item.done ? 'line-through text-zinc-400' : 'text-zinc-800 dark:text-zinc-200'}>
                      {item.label}
                    </span>
                  </label>
                ))}
              </div>
            </section>

            <section className="border-t border-zinc-200 pt-4 dark:border-zinc-800">
              <div className="flex items-center justify-between mb-2.5">
                <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  Entretiens ({app.interviews?.length || 0})
                </h3>
                <Button size="sm" variant="ghost" onClick={() => setIvOpen((v) => !v)}>
                  <Calendar size={13} />
                  Planifier
                </Button>
              </div>

              {ivOpen && (
                <form
                  onSubmit={addInterview}
                  className="mb-3 space-y-2 rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <div className="grid grid-cols-2 gap-2">
                    <input className={inputClass} value={iTitle} onChange={(e) => setITitle(e.target.value)} placeholder="Intitulé" required />
                    <select className={selectClass} value={iType} onChange={(e) => setIType(e.target.value as Interview['interview_type'])}>
                      <option value="rh">RH</option>
                      <option value="technique">Technique</option>
                      <option value="manager">Manager</option>
                      <option value="test">Test</option>
                      <option value="autre">Autre</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input type="datetime-local" className={inputClass} value={iDate} onChange={(e) => setIDate(e.target.value)} required />
                    <input type="number" className={inputClass} value={iDuration} onChange={(e) => setIDuration(Number(e.target.value))} min={15} max={240} />
                  </div>
                  <input className={inputClass} value={iLoc} onChange={(e) => setILoc(e.target.value)} placeholder="Lien visio ou adresse" />
                  <Button type="submit" variant="primary" size="sm">Enregistrer</Button>
                </form>
              )}

              {(app.interviews?.length || 0) === 0 ? (
                <p className="text-xs text-zinc-500">Aucun entretien planifié.</p>
              ) : (
                <div className="space-y-2">
                  {app.interviews!.map((iv) => (
                    <div
                      key={iv.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-zinc-200 px-3 py-2 dark:border-zinc-800"
                    >
                      <div className="min-w-0">
                        <div className="text-[13px] font-medium text-zinc-900 dark:text-zinc-100 truncate">
                          {iv.title} · {INTERVIEW_TYPE_LABELS[iv.interview_type]}
                        </div>
                        <div className="text-xs text-zinc-500">
                          {formatParisDate(iv.scheduled_at)} ({iv.duration_min} min)
                        </div>
                      </div>
                      <a
                        href={`/api/interviews/${iv.id}/ics`}
                        title="Exporter .ics"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                      >
                        <Download size={14} />
                      </a>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="border-t border-zinc-200 pt-4 dark:border-zinc-800">
              <div className="flex items-center justify-between mb-2.5">
                <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  Contacts ({app.contacts?.length || 0})
                </h3>
                <Button size="sm" variant="ghost" onClick={() => setContactOpen((v) => !v)}>
                  <UserPlus size={13} />
                  Ajouter
                </Button>
              </div>

              {contactOpen && (
                <form
                  onSubmit={addContact}
                  className="mb-3 space-y-2 rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <div className="grid grid-cols-2 gap-2">
                    <input className={inputClass} value={cName} onChange={(e) => setCName(e.target.value)} placeholder="Nom" required />
                    <input className={inputClass} value={cRole} onChange={(e) => setCRole(e.target.value)} placeholder="Rôle" />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input type="email" className={inputClass} value={cEmail} onChange={(e) => setCEmail(e.target.value)} placeholder="E-mail" />
                    <input className={inputClass} value={cPhone} onChange={(e) => setCPhone(e.target.value)} placeholder="Téléphone" />
                  </div>
                  <Button type="submit" variant="primary" size="sm">
                    <Plus size={13} />
                    Ajouter
                  </Button>
                </form>
              )}

              {(app.contacts?.length || 0) === 0 ? (
                <p className="text-xs text-zinc-500">Aucun contact.</p>
              ) : (
                <div className="space-y-2">
                  {app.contacts!.map((ct) => (
                    <div
                      key={ct.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-zinc-200 px-3 py-2 dark:border-zinc-800"
                    >
                      <div className="min-w-0">
                        <div className="text-[13px] font-medium text-zinc-900 dark:text-zinc-100">
                          {ct.name}
                          {ct.role ? ` · ${ct.role}` : ''}
                        </div>
                        <div className="text-xs text-zinc-500">
                          {[ct.email, ct.phone].filter(Boolean).join(' · ') || '—'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await api.applications.deleteContact(app.id, ct.id);
                          await load(app.id);
                        }}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md text-zinc-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/15 cursor-pointer"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {app.notes && (
              <section className="border-t border-zinc-200 pt-4 dark:border-zinc-800">
                <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 mb-1.5">Notes</h3>
                <p className="text-[13px] text-zinc-600 dark:text-zinc-300 whitespace-pre-line leading-relaxed">
                  {app.notes}
                </p>
              </section>
            )}

            <section className="border-t border-zinc-200 pt-4 dark:border-zinc-800">
              <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 mb-2.5">Historique</h3>
              <ol className="space-y-2.5">
                {(app.timeline || []).map((ev) => (
                  <li key={ev.id} className="flex items-start gap-2.5 text-xs">
                    <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-blue-600 shrink-0" />
                    <div>
                      <div className="text-zinc-800 dark:text-zinc-200">{ev.label}</div>
                      <div className="text-zinc-400 font-mono">{formatParisDate(ev.created_at)}</div>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          </div>
        )}
      </aside>
    </div>
  );
};
