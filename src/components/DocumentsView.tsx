import React, { useRef, useState } from 'react';
import { FileText, Gauge, Mail, Plus, Trash2, Upload, X } from 'lucide-react';
import { api } from '../api';
import {
  CATEGORY_LABELS,
  type CoverLetter,
  type CvCategory,
  type SavedCv,
} from '../types';

interface DocumentsViewProps {
  cvs: SavedCv[];
  letters: CoverLetter[];
  onRefresh: () => Promise<void>;
  onAnalyzeCv: (cv: SavedCv) => void;
  onAnalyzeLetter: (letter: CoverLetter) => void;
}

export const DocumentsView: React.FC<DocumentsViewProps> = ({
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

  const resetModal = () => {
    setName('');
    setCategory('alternance');
    setVersion('v1');
    setTags('');
    setFileName(null);
    setContentText('');
    setNotes('');
    setError(null);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setParsing(true);
    setError(null);
    try {
      // Import dynamique : pdfjs-dist et mammoth ne sont chargés qu'au besoin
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
        await api.cvs.create({
          name,
          category,
          version,
          tags,
          file_name: fileName,
          content_text: contentText,
          notes,
        });
      } else {
        await api.letters.create({
          name,
          category,
          content_text: contentText,
          notes,
        });
      }
      setModalOpen(false);
      resetModal();
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur de sauvegarde');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="hub-container">
      <div className="page-head">
        <div className="toolbar-left">
          <h2 className="page-title">Documents</h2>
          <div className="pill-group" role="tablist">
            <button
              type="button"
              className={`pill-btn ${subTab === 'cvs' ? 'active' : ''}`}
              onClick={() => setSubTab('cvs')}
            >
              CV ({cvs.length})
            </button>
            <button
              type="button"
              className={`pill-btn ${subTab === 'letters' ? 'active' : ''}`}
              onClick={() => setSubTab('letters')}
            >
              Lettres ({letters.length})
            </button>
          </div>
        </div>

        <button
          type="button"
          className="btn-primary"
          onClick={() => {
            resetModal();
            setModalOpen(true);
          }}
        >
          <Plus size={15} />
          {subTab === 'cvs' ? 'Ajouter un CV' : 'Ajouter une lettre'}
        </button>
      </div>

      {subTab === 'cvs' ? (
        cvs.length === 0 ? (
          <div className="table-card">
            <div className="empty-state">
              <FileText size={26} />
              <p>Aucun CV enregistré.</p>
              <button type="button" className="btn-secondary" onClick={() => setModalOpen(true)}>
                <Upload size={14} />
                Importer un CV
              </button>
            </div>
          </div>
        ) : (
          <div className="cv-grid">
            {cvs.map((cv) => (
              <article key={cv.id} className="cv-card">
                <div className="cv-card-head">
                  <div>
                    <div className="row-actions">
                      <span className={`cat-badge cat-${cv.category}`}>
                        {CATEGORY_LABELS[cv.category]}
                      </span>
                      <span className="scope-chip">{cv.version}</span>
                    </div>
                    <h3 className="cv-card-title">{cv.name}</h3>
                  </div>
                  <button
                    type="button"
                    className="icon-btn icon-btn-danger"
                    title="Supprimer"
                    onClick={async () => {
                      if (!window.confirm(`Supprimer "${cv.name}" ?`)) return;
                      await api.cvs.delete(cv.id);
                      await onRefresh();
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>

                {cv.file_name && <div className="cv-file-meta">{cv.file_name}</div>}
                <p className="cv-excerpt">
                  {cv.content_text.slice(0, 200).trim()}
                  {cv.content_text.length > 200 ? '…' : ''}
                </p>

                <div className="cv-card-foot">
                  <span className="text-muted">
                    {cv.usage_count} envoi{cv.usage_count > 1 ? 's' : ''} · {cv.success_count} retour
                    {cv.success_count > 1 ? 's' : ''} positif{cv.success_count > 1 ? 's' : ''}
                  </span>
                  <button
                    type="button"
                    className="btn-secondary btn-sm"
                    onClick={() => onAnalyzeCv(cv)}
                  >
                    <Gauge size={13} />
                    ATS
                  </button>
                </div>
              </article>
            ))}
          </div>
        )
      ) : letters.length === 0 ? (
        <div className="table-card">
          <div className="empty-state">
            <Mail size={26} />
            <p>Aucune lettre de motivation enregistrée.</p>
            <button type="button" className="btn-secondary" onClick={() => setModalOpen(true)}>
              <Plus size={14} />
              Ajouter une lettre
            </button>
          </div>
        </div>
      ) : (
        <div className="cv-grid">
          {letters.map((l) => (
            <article key={l.id} className="cv-card">
              <div className="cv-card-head">
                <div>
                  <span className={`cat-badge cat-${l.category}`}>
                    {CATEGORY_LABELS[l.category]}
                  </span>
                  <h3 className="cv-card-title">{l.name}</h3>
                </div>
                <button
                  type="button"
                  className="icon-btn icon-btn-danger"
                  title="Supprimer"
                  onClick={async () => {
                    if (!window.confirm(`Supprimer "${l.name}" ?`)) return;
                    await api.letters.delete(l.id);
                    await onRefresh();
                  }}
                >
                  <Trash2 size={14} />
                </button>
              </div>

              <p className="cv-excerpt">
                {l.content_text.slice(0, 220).trim()}
                {l.content_text.length > 220 ? '…' : ''}
              </p>

              <div className="cv-card-foot">
                <span className="text-muted">{l.notes || 'Lettre'}</span>
                <button
                  type="button"
                  className="btn-secondary btn-sm"
                  onClick={() => onAnalyzeLetter(l)}
                >
                  <Gauge size={13} />
                  ATS
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h3>{subTab === 'cvs' ? 'Ajouter un CV' : 'Ajouter une lettre'}</h3>
              <button type="button" className="icon-btn" onClick={() => setModalOpen(false)}>
                <X size={16} />
              </button>
            </div>

            <form className="modal-form" onSubmit={handleSave}>
              <div className="upload-drop-bar">
                <input
                  ref={fileRef}
                  type="file"
                  accept=".pdf,.docx,.txt"
                  hidden
                  onChange={handleFileChange}
                />
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={parsing}
                  onClick={() => fileRef.current?.click()}
                >
                  <Upload size={14} />
                  {parsing ? 'Lecture...' : 'Importer PDF / DOCX / TXT'}
                </button>
                {fileName && <span className="text-muted">{fileName}</span>}
              </div>

              <div className="form-grid-2">
                <label className="field-label">
                  <span>Nom *</span>
                  <input
                    className="field-input"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </label>

                <label className="field-label">
                  <span>Catégorie</span>
                  <select
                    className="field-select"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as CvCategory)}
                  >
                    <option value="alternance">Alternance</option>
                    <option value="stage">Stage</option>
                    <option value="job_etudiant">Job étudiant</option>
                    <option value="cdi_cdd">CDI / CDD</option>
                    <option value="general">Général</option>
                  </select>
                </label>
              </div>

              {subTab === 'cvs' && (
                <div className="form-grid-2">
                  <label className="field-label">
                    <span>Version</span>
                    <input
                      className="field-input"
                      value={version}
                      onChange={(e) => setVersion(e.target.value)}
                      placeholder="v1"
                    />
                  </label>
                  <label className="field-label">
                    <span>Mots-clés / Tags</span>
                    <input
                      className="field-input"
                      value={tags}
                      onChange={(e) => setTags(e.target.value)}
                      placeholder="React, TypeScript, Docker"
                    />
                  </label>
                </div>
              )}

              <label className="field-label">
                <span>Contenu *</span>
                <textarea
                  className="field-textarea"
                  rows={8}
                  required
                  value={contentText}
                  onChange={(e) => setContentText(e.target.value)}
                />
              </label>

              <label className="field-label">
                <span>Notes</span>
                <input
                  className="field-input"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </label>

              {error && <div className="alert-error">{error}</div>}

              <div className="modal-foot">
                <button type="button" className="btn-secondary" onClick={() => setModalOpen(false)}>
                  Annuler
                </button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? 'Enregistrement...' : 'Sauvegarder'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
