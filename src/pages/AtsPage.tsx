import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Check, Info, Save, Upload, XCircle } from 'lucide-react';
import { api } from '../api';
import { analyzeCv } from '../engine/atsAnalyzer';
import { getFilterModes, SAMPLE_COVER_LETTER, SAMPLE_CV, SAMPLE_OFFER } from '../engine/presets';
import type { DocumentType, FilterModeId } from '../engine/types';
import type { Application, SavedCv } from '../types';
import { Button, PageHeader, selectSmClass, textareaClass } from '../components/ui';

interface AtsPageProps {
  cvs: SavedCv[];
  applications: Application[];
  initialCvId?: string | null;
  initialApplicationId?: string | null;
  onRefresh: () => Promise<void>;
}

const MODES: { id: FilterModeId; label: string }[] = [
  { id: 'standard', label: 'Standard' },
  { id: 'strict', label: 'Strict' },
  { id: 'recruiter', label: 'Recruteur' },
  { id: 'keywords', label: 'Mots-clés' },
];

export const AtsPage: React.FC<AtsPageProps> = ({
  cvs,
  applications,
  initialCvId,
  initialApplicationId,
  onRefresh,
}) => {
  const [docType, setDocType] = useState<DocumentType>('cv');
  const [modeId, setModeId] = useState<FilterModeId>('standard');
  const [selectedCvId, setSelectedCvId] = useState(initialCvId || '');
  const [selectedAppId, setSelectedAppId] = useState(initialApplicationId || '');

  const [docText, setDocText] = useState(SAMPLE_CV);
  const [offerText, setOfferText] = useState(SAMPLE_OFFER);
  const [cvView, setCvView] = useState<'edit' | 'preview'>('edit');
  const [toast, setToast] = useState<string | null>(null);
  const [parsing, setParsing] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (initialCvId) {
      const found = cvs.find((c) => c.id === initialCvId);
      if (found) {
        setSelectedCvId(found.id);
        setDocText(found.content_text);
        setDocType('cv');
      }
    }
  }, [initialCvId, cvs]);

  useEffect(() => {
    if (initialApplicationId) {
      const app = applications.find((a) => a.id === initialApplicationId);
      if (app) {
        setSelectedAppId(app.id);
        if (app.offer_text) setOfferText(app.offer_text);
        if (app.cv_id) {
          const found = cvs.find((c) => c.id === app.cv_id);
          if (found) {
            setSelectedCvId(found.id);
            setDocText(found.content_text);
          }
        }
      }
    }
  }, [initialApplicationId, applications, cvs]);

  const activeMode = getFilterModes(docType)[modeId];
  const analysis = useMemo(() => {
    if (!docText.trim()) return null;
    return analyzeCv(docText, offerText, activeMode, [], docType);
  }, [docText, offerText, activeMode, docType]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setParsing(true);
    try {
      const { parseUploadedFile } = await import('../engine/fileParser');
      const parsed = await parseUploadedFile(file);
      setDocText(parsed.text);
    } finally {
      setParsing(false);
      e.target.value = '';
    }
  };

  const scoreTone =
    !analysis
      ? 'text-zinc-400'
      : analysis.globalScore >= 75
        ? 'text-emerald-600 dark:text-emerald-400'
        : analysis.globalScore >= 50
          ? 'text-amber-600 dark:text-amber-400'
          : 'text-red-600 dark:text-red-400';

  const foundKw = analysis ? analysis.keywords.filter((k) => k.foundInCv) : [];
  const missingKw = analysis ? analysis.keywords.filter((k) => !k.foundInCv) : [];

  return (
    <div className="flex flex-col min-h-full">
      <PageHeader
        title="Analyseur ATS"
        left={
          <div className="inline-flex rounded-md border border-zinc-200 bg-zinc-50 p-0.5 dark:border-zinc-800 dark:bg-zinc-900">
            <button
              type="button"
              onClick={() => {
                setDocType('cv');
                if (docText === SAMPLE_COVER_LETTER) setDocText(SAMPLE_CV);
              }}
              className={`rounded px-2.5 py-1 text-xs font-medium cursor-pointer ${
                docType === 'cv'
                  ? 'bg-white text-zinc-900 shadow-2xs dark:bg-zinc-800 dark:text-zinc-100'
                  : 'text-zinc-500'
              }`}
            >
              CV
            </button>
            <button
              type="button"
              onClick={() => {
                setDocType('cover_letter');
                if (docText === SAMPLE_CV) setDocText(SAMPLE_COVER_LETTER);
              }}
              className={`rounded px-2.5 py-1 text-xs font-medium cursor-pointer ${
                docType === 'cover_letter'
                  ? 'bg-white text-zinc-900 shadow-2xs dark:bg-zinc-800 dark:text-zinc-100'
                  : 'text-zinc-500'
              }`}
            >
              Lettre
            </button>
          </div>
        }
        right={
          <div className="flex flex-wrap items-center gap-2">
            <input ref={fileRef} type="file" accept=".pdf,.docx,.txt" hidden onChange={handleUpload} />
            <Button size="sm" disabled={parsing} onClick={() => fileRef.current?.click()}>
              <Upload size={13} />
              {parsing ? 'Lecture...' : 'Importer'}
            </Button>

            <select
              className={`${selectSmClass} max-w-44`}
              value={selectedCvId}
              onChange={(e) => {
                setSelectedCvId(e.target.value);
                const cv = cvs.find((c) => c.id === e.target.value);
                if (cv) {
                  setDocText(cv.content_text);
                  setDocType('cv');
                }
              }}
            >
              <option value="">CV en mémoire...</option>
              {cvs.map((cv) => (
                <option key={cv.id} value={cv.id}>{cv.name}</option>
              ))}
            </select>

            <select
              className={`${selectSmClass} max-w-48`}
              value={selectedAppId}
              onChange={(e) => {
                setSelectedAppId(e.target.value);
                const app = applications.find((a) => a.id === e.target.value);
                if (app?.offer_text) setOfferText(app.offer_text);
              }}
            >
              <option value="">Offre liée...</option>
              {applications.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.company} — {a.role}
                </option>
              ))}
            </select>

            {selectedAppId && analysis && (
              <Button
                size="sm"
                variant="primary"
                onClick={async () => {
                  await api.applications.update(selectedAppId, {
                    ats_score: analysis.globalScore,
                    cv_id: selectedCvId || undefined,
                    offer_text: offerText,
                  });
                  await onRefresh();
                  setToast(`Score ${analysis.globalScore}/100 enregistré.`);
                  window.setTimeout(() => setToast(null), 2500);
                }}
              >
                <Check size={13} />
                Enregistrer ({analysis.globalScore})
              </Button>
            )}

            {docType === 'cv' && (
              <Button
                size="sm"
                onClick={async () => {
                  const name = window.prompt('Nom du CV à sauvegarder :', 'Nouveau CV');
                  if (!name?.trim()) return;
                  const created = await api.cvs.create({
                    name: name.trim(),
                    category: 'alternance',
                    content_text: docText,
                  });
                  setSelectedCvId(created.id);
                  await onRefresh();
                  setToast(`CV "${created.name}" sauvegardé.`);
                  window.setTimeout(() => setToast(null), 2500);
                }}
              >
                <Save size={13} />
                Sauver CV
              </Button>
            )}
          </div>
        }
      />

      {toast && (
        <div className="border-b border-emerald-200 bg-emerald-50 px-6 py-2 text-xs font-medium text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-500/15 dark:text-emerald-300">
          {toast}
        </div>
      )}

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-zinc-200 dark:divide-zinc-800">
        {/* Colonne gauche : Document & Offre */}
        <div className="lg:col-span-7 p-6 space-y-5">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <div className="flex items-center gap-2">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  {docType === 'cv' ? 'Contenu du CV' : 'Lettre de motivation'}
                </label>
                <div className="inline-flex rounded border border-zinc-200 bg-zinc-50 p-0.5 dark:border-zinc-800 dark:bg-zinc-900">
                  <button
                    type="button"
                    onClick={() => setCvView('edit')}
                    className={`rounded px-2 py-0.5 text-[11px] font-medium cursor-pointer ${
                      cvView === 'edit'
                        ? 'bg-white text-zinc-900 shadow-2xs dark:bg-zinc-800 dark:text-zinc-100'
                        : 'text-zinc-500'
                    }`}
                  >
                    Éditer
                  </button>
                  <button
                    type="button"
                    onClick={() => setCvView('preview')}
                    className={`rounded px-2 py-0.5 text-[11px] font-medium cursor-pointer ${
                      cvView === 'preview'
                        ? 'bg-white text-zinc-900 shadow-2xs dark:bg-zinc-800 dark:text-zinc-100'
                        : 'text-zinc-500'
                    }`}
                  >
                    Surlignage
                  </button>
                </div>
              </div>
              <span className="font-mono text-[11px] text-zinc-400 tabular-nums">
                {docText.trim() ? docText.trim().split(/\s+/).length : 0} mots
              </span>
            </div>
            {cvView === 'edit' ? (
              <textarea
                className={`${textareaClass} font-mono text-xs leading-relaxed`}
                rows={13}
                value={docText}
                onChange={(e) => setDocText(e.target.value)}
              />
            ) : (
              <div className="max-h-80 overflow-y-auto rounded-md border border-zinc-200 bg-white p-3.5 font-mono text-xs leading-relaxed whitespace-pre-wrap text-zinc-800 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200">
                {(() => {
                  const terms = foundKw.map((k) => k.term).filter((t) => t.length >= 2);
                  if (terms.length === 0) return docText;
                  const escaped = terms
                    .sort((a, b) => b.length - a.length)
                    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
                  const re = new RegExp(`(${escaped.join('|')})`, 'gi');
                  return docText.split(re).map((part, idx) =>
                    idx % 2 === 1 ? (
                      <mark
                        key={idx}
                        className="rounded-xs bg-emerald-100 px-0.5 text-emerald-900 dark:bg-emerald-500/25 dark:text-emerald-200"
                      >
                        {part}
                      </mark>
                    ) : (
                      part
                    )
                  );
                })()}
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
              Texte de l’offre d’emploi
            </label>
            <textarea
              className={`${textareaClass} text-xs leading-relaxed`}
              rows={7}
              value={offerText}
              onChange={(e) => setOfferText(e.target.value)}
            />
          </div>
        </div>

        {/* Colonne droite : Résultat & Diagnostic */}
        <div className="lg:col-span-5 p-6 space-y-5 bg-zinc-50/50 dark:bg-zinc-900/30">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs text-zinc-500">Score global</div>
              <div className={`text-3xl font-bold font-mono tabular-nums ${scoreTone}`}>
                {analysis ? `${analysis.globalScore}/100` : '—'}
              </div>
            </div>
            <div className="inline-flex rounded-md border border-zinc-200 bg-white p-0.5 dark:border-zinc-800 dark:bg-zinc-950">
              {MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setModeId(m.id)}
                  className={`rounded px-2 py-1 text-[11px] font-medium cursor-pointer ${
                    modeId === m.id
                      ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                      : 'text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {analysis && (
            <>
              <div className="space-y-2.5 rounded-lg border border-zinc-200 bg-white p-3.5 dark:border-zinc-800 dark:bg-zinc-950">
                {(
                  [
                    ...(analysis.subscores.offer !== null
                      ? [['Adéquation offre', analysis.subscores.offer] as [string, number]]
                      : []),
                    ['Structure', analysis.subscores.structure],
                    ['Lisibilité', analysis.subscores.readability],
                    ['Impact', analysis.subscores.impact],
                  ] as [string, number][]
                ).map(([label, val]) => (
                  <div key={label} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-zinc-600 dark:text-zinc-400">{label}</span>
                      <span className="font-mono font-medium tabular-nums text-zinc-900 dark:text-zinc-100">
                        {val}%
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-zinc-100 overflow-hidden dark:bg-zinc-800">
                      <div
                        className="h-full rounded-full bg-blue-600 dark:bg-blue-500"
                        style={{ width: `${val}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-3">
                <div>
                  <div className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                    Mots-clés trouvés ({foundKw.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {foundKw.length === 0 ? (
                      <span className="text-xs text-zinc-400">Aucun</span>
                    ) : (
                      foundKw.slice(0, 24).map((k) => (
                        <span
                          key={k.term}
                          className="rounded bg-emerald-50 px-2 py-0.5 text-xs text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300"
                        >
                          {k.term}
                        </span>
                      ))
                    )}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                    Mots-clés manquants ({missingKw.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {missingKw.length === 0 ? (
                      <span className="text-xs text-zinc-400">Aucun</span>
                    ) : (
                      missingKw.slice(0, 24).map((k) => (
                        <span
                          key={k.term}
                          className="rounded bg-red-50 px-2 py-0.5 text-xs text-red-700 dark:bg-red-500/15 dark:text-red-300"
                        >
                          {k.term}
                        </span>
                      ))
                    )}
                  </div>
                </div>
              </div>

              {analysis.issues.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Points d’attention ({analysis.issues.length})
                  </div>
                  <div className="space-y-1.5">
                    {analysis.issues.slice(0, 8).map((issue, idx) => (
                      <div
                        key={idx}
                        className="flex items-start gap-2 rounded-md border border-zinc-200 bg-white px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-950"
                      >
                        {issue.severity === 'critical' ? (
                          <XCircle size={14} className="mt-0.5 shrink-0 text-red-500" />
                        ) : issue.severity === 'warning' ? (
                          <AlertTriangle size={14} className="mt-0.5 shrink-0 text-amber-500" />
                        ) : (
                          <Info size={14} className="mt-0.5 shrink-0 text-blue-500" />
                        )}
                        <div>
                          <div className="font-medium text-zinc-900 dark:text-zinc-100">
                            {issue.title}
                          </div>
                          <div className="text-zinc-500 dark:text-zinc-400">{issue.detail}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
