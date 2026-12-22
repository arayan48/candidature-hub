import React, { useRef, useState } from 'react';
import { FileText, Gauge, Mail, Plus, Trash2, Upload } from 'lucide-react';
import { api } from '../api';
import { CATEGORY_LABELS, type CoverLetter, type CvCategory, type SavedCv } from '../types';
import {
  Button,
  categoryClass,
  Field,
  inputClass,
  Modal,
  PageHeader,
  selectClass,
  textareaClass,
} from '../components/ui';

interface DocumentsPageProps {
  cvs: SavedCv[];
  letters: CoverLetter[];
  onRefresh: () => Promise<void>;
  onAnalyzeCv: (cv: SavedCv) => void;
  onAnalyzeLetter: (letter: CoverLetter) => void;
}

export const DocumentsPage: React.FC<DocumentsPageProps> = ({
  cvs,
  letters,
  onRefresh,
  onAnalyzeCv,
  onAnalyzeLetter,
}) => {
  const [subTab, setSubTab] = useState<'cvs' | 'letters'>('cvs');
  const [modalOpen, setModalOpen] = useState(false);

  const [name, setName] = useState('');
  const [category, setCategory] = useState<CvCategory>('alternance');
  const [version, setVersion] = useState('v1');
  const [tags, setTags] = useState('');
  const [fileName, setFileName] = useState<string | null>(null);
  const [contentText, setContentText] = useState('');
  const [notes, setNotes] = useState('');
  const [parsing, setParsing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const reset = () => {
    setName('');
    setCategory('alternance');
    setVersion('v1');
    setTags('');
    setFileName(null);
    setContentText('');
    setNotes('');
    setError(null);
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setParsing(true);
    setError(null);
    try {
      const { parseUploadedFile } = await import('../engine/fileParser');
      const parsed = await parseUploadedFile(file);
      setFileName(file.name);
      setContentText(parsed.text);
      if (!name.trim()) setName(file.name.replace(/\.(pdf|docx|txt)$/i, ''));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lecture impossible');
    } finally {
      setParsing(false);
      e.target.value = '';
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (subTab === 'cvs') {
        await api.cvs.create({ name, category, version, tags, file_name: fileName, content_text: contentText, notes });
      } else {
        await api.letters.create({ name, category, content_text: contentText, notes });
      }
      setModalOpen(false);
      reset();
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur de sauvegarde');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col min-h-full">
      <PageHeader
        title="Documents"
        left={
          <div className="inline-flex rounded-md border border-zinc-200 bg-zinc-50 p-0.5 dark:border-zinc-800 dark:bg-zinc-900">
            <button
              type="button"
              onClick={() => setSubTab('cvs')}
              className={`rounded px-2.5 py-1 text-xs font-medium cursor-pointer ${
                subTab === 'cvs'
                  ? 'bg-white text-zinc-900 shadow-2xs dark:bg-zinc-800 dark:text-zinc-100'
                  : 'text-zinc-500'
              }`}
            >
              CV ({cvs.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('letters')}
              className={`rounded px-2.5 py-1 text-xs font-medium cursor-pointer ${
                subTab === 'letters'
                  ? 'bg-white text-zinc-900 shadow-2xs dark:bg-zinc-800 dark:text-zinc-100'
                  : 'text-zinc-500'
              }`}
            >
              Lettres ({letters.length})
            </button>
          </div>
        }
        right={
          <Button
            variant="primary"
            onClick={() => {
              reset();
              setModalOpen(true);
            }}
          >
            <Plus size={14} />
            {subTab === 'cvs' ? 'Ajouter un CV' : 'Ajouter une lettre'}
          </Button>
        }
      />

      <div className="p-6">
        {subTab === 'cvs' ? (
          cvs.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-zinc-300 py-16 text-center dark:border-zinc-800">
              <FileText size={22} className="text-zinc-400 mb-2" />
              <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-3">Aucun CV enregistré</p>
              <Button size="sm" variant="primary" onClick={() => setModalOpen(true)}>
                <Upload size={13} />
                Importer un CV
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {cvs.map((cv) => (
                <article
                  key={cv.id}
                  className="flex flex-col justify-between rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className={`rounded px-2 py-0.5 text-[11px] font-medium ${categoryClass(cv.category)}`}>
                          {CATEGORY_LABELS[cv.category]}
                        </span>
                        <span className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[11px] text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                          {cv.version}
                        </span>
                      </div>
                      <button
                        type="button"
                        title="Supprimer"
                        onClick={async () => {
                          if (!window.confirm(`Supprimer "${cv.name}" ?`)) return;
                          await api.cvs.delete(cv.id);
                          await onRefresh();
                        }}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md text-zinc-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/15 cursor-pointer"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                    <h3 className="mt-2.5 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      {cv.name}
                    </h3>
                    {cv.file_name && (
                      <div className="mt-0.5 font-mono text-[11px] text-zinc-400">{cv.file_name}</div>
                    )}
                    <p className="mt-2.5 line-clamp-4 whitespace-pre-line text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                      {cv.content_text.slice(0, 220)}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-zinc-200 pt-3 dark:border-zinc-800">
                    <span className="text-xs text-zinc-500 tabular-nums">
                      {cv.usage_count} envoi{cv.usage_count > 1 ? 's' : ''} · {cv.success_count} positif
                      {cv.success_count > 1 ? 's' : ''}
                    </span>
                    <Button size="sm" onClick={() => onAnalyzeCv(cv)}>
                      <Gauge size={13} />
                      ATS
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          )
        ) : letters.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-zinc-300 py-16 text-center dark:border-zinc-800">
            <Mail size={22} className="text-zinc-400 mb-2" />
            <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-3">
              Aucune lettre enregistrée
            </p>
            <Button size="sm" variant="primary" onClick={() => setModalOpen(true)}>
              <Plus size={13} />
              Ajouter une lettre
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {letters.map((l) => (
              <article
                key={l.id}
                className="flex flex-col justify-between rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className={`rounded px-2 py-0.5 text-[11px] font-medium ${categoryClass(l.category)}`}>
                      {CATEGORY_LABELS[l.category]}
                    </span>
                    <button
                      type="button"
                      title="Supprimer"
                      onClick={async () => {
                        if (!window.confirm(`Supprimer "${l.name}" ?`)) return;
                        await api.letters.delete(l.id);
                        await onRefresh();
                      }}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md text-zinc-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/15 cursor-pointer"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <h3 className="mt-2.5 text-sm font-semibold text-zinc-900 dark:text-zinc-100">{l.name}</h3>
                  <p className="mt-2 line-clamp-4 whitespace-pre-line text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                    {l.content_text.slice(0, 220)}
                  </p>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-zinc-200 pt-3 dark:border-zinc-800">
                  <span className="text-xs text-zinc-500">{l.notes || 'Lettre'}</span>
                  <Button size="sm" onClick={() => onAnalyzeLetter(l)}>
                    <Gauge size={13} />
                    ATS
                  </Button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      <Modal
        open={modalOpen}
        title={subTab === 'cvs' ? 'Ajouter un CV' : 'Ajouter une lettre'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-3.5">
          <div className="flex flex-wrap items-center gap-3 rounded-lg border border-dashed border-zinc-300 bg-zinc-50 p-3 dark:border-zinc-700 dark:bg-zinc-900">
            <input ref={fileRef} type="file" accept=".pdf,.docx,.txt" hidden onChange={handleFile} />
            <Button size="sm" disabled={parsing} onClick={() => fileRef.current?.click()}>
              <Upload size={13} />
              {parsing ? 'Lecture...' : 'Importer PDF / DOCX / TXT'}
            </Button>
            {fileName && <span className="font-mono text-xs text-zinc-500">{fileName}</span>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Nom *">
              <input className={inputClass} required value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label="Catégorie">
              <select className={selectClass} value={category} onChange={(e) => setCategory(e.target.value as CvCategory)}>
                <option value="alternance">Alternance</option>
                <option value="stage">Stage</option>
                <option value="job_etudiant">Job étudiant</option>
                <option value="cdi_cdd">CDI / CDD</option>
                <option value="general">Général</option>
              </select>
            </Field>
          </div>

          {subTab === 'cvs' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Version">
                <input className={inputClass} value={version} onChange={(e) => setVersion(e.target.value)} />
              </Field>
              <Field label="Tags">
                <input className={inputClass} value={tags} onChange={(e) => setTags(e.target.value)} placeholder="React, TypeScript, Docker" />
              </Field>
            </div>
          )}

          <Field label="Contenu *">
            <textarea className={textareaClass} rows={8} required value={contentText} onChange={(e) => setContentText(e.target.value)} />
          </Field>

          <Field label="Notes">
            <input className={inputClass} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>

          {error && (
            <div className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-500/15 dark:text-red-300">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button onClick={() => setModalOpen(false)}>Annuler</Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'Enregistrement...' : 'Sauvegarder'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
