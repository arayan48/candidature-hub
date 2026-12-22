import React, { useRef, useState } from 'react';
import { FileText, Gauge, Plus, Trash2, Upload, X } from 'lucide-react';
import { api } from '../api';
import { parseUploadedFile } from '../engine/fileParser';
import { CATEGORY_LABELS, type CvCategory, type SavedCv } from '../types';

interface CvLibraryViewProps {
  cvs: SavedCv[];
  onRefresh: () => Promise<void>;
  onAnalyzeCv: (cv: SavedCv) => void;
}

export const CvLibraryView: React.FC<CvLibraryViewProps> = ({
  cvs,
  onRefresh,
  onAnalyzeCv,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<CvCategory>('alternance');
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
      const parsed = await parseUploadedFile(file);
      setFileName(file.name);
      setContentText(parsed.text);
      if (!name.trim()) {
        setName(file.name.replace(/\.(pdf|docx|txt)$/i, ''));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lecture du fichier impossible');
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
      await api.cvs.create({
        name,
        category,
        file_name: fileName,
        content_text: contentText,
        notes,
      });
      setModalOpen(false);
      resetModal();
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sauvegarde impossible');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (cv: SavedCv) => {
    if (!window.confirm(`Supprimer le CV "${cv.name}" de la mémoire ?`)) return;
    await api.cvs.delete(cv.id);
    await onRefresh();
  };

  return (
    <div className="hub-container">
      <div className="page-head">
        <div>
          <h2 className="page-title">Mémoire de CV</h2>
          <p className="page-subtitle">
            Stocke tes différentes versions de CV (PDF, DOCX ou texte) pour les lier à tes candidatures et les passer à l’ATS.
          </p>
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
          Sauvegarder un CV
        </button>
      </div>

      {cvs.length === 0 ? (
        <div className="table-card">
          <div className="empty-state">
            <FileText size={28} />
            <p>Aucun CV enregistré en mémoire pour le moment.</p>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                resetModal();
                setModalOpen(true);
              }}
            >
              <Upload size={14} />
              Importer mon premier CV
            </button>
          </div>
        </div>
      ) : (
        <div className="cv-grid">
          {cvs.map((cv) => (
            <article key={cv.id} className="cv-card">
              <div className="cv-card-head">
                <div>
                  <span className={`cat-badge cat-${cv.category}`}>
                    {CATEGORY_LABELS[cv.category]}
                  </span>
                  <h3 className="cv-card-title">{cv.name}</h3>
                </div>
                <button
                  type="button"
                  className="icon-btn icon-btn-danger"
                  title="Supprimer"
                  onClick={() => handleDelete(cv)}
                >
                  <Trash2 size={14} />
                </button>
              </div>

              {cv.file_name && <div className="cv-file-meta">{cv.file_name}</div>}

              <p className="cv-excerpt">
                {cv.content_text.slice(0, 220).trim()}
                {cv.content_text.length > 220 ? '…' : ''}
              </p>

              {cv.notes && <div className="cv-notes">{cv.notes}</div>}

              <div className="cv-card-foot">
                <span className="text-muted">
                  Lié à {cv.usage_count} candidature{cv.usage_count > 1 ? 's' : ''}
                </span>
                <button
                  type="button"
                  className="btn-secondary btn-sm"
                  onClick={() => onAnalyzeCv(cv)}
                >
                  <Gauge size={13} />
                  Analyser ATS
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
              <h3>Sauvegarder un CV en mémoire</h3>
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
                  {parsing ? 'Extraction...' : 'Importer un PDF / DOCX / TXT'}
                </button>
                <span className="text-muted">
                  {fileName ? `Fichier chargé : ${fileName}` : 'ou colle directement le texte ci-dessous'}
                </span>
              </div>

              <div className="form-grid-2">
                <label className="field-label">
                  <span>Nom du CV *</span>
                  <input
                    type="text"
                    className="field-input"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ex : CV Alternance Dev Full-Stack 2026"
                  />
                </label>

                <label className="field-label">
                  <span>Cible</span>
                  <select
                    className="field-select"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as CvCategory)}
                  >
                    <option value="alternance">Alternance</option>
                    <option value="stage">Stage</option>
                    <option value="job_etudiant">Job étudiant</option>
                    <option value="general">Général</option>
                  </select>
                </label>
              </div>

              <label className="field-label">
                <span>Contenu texte du CV *</span>
                <textarea
                  className="field-textarea"
                  rows={8}
                  required
                  value={contentText}
                  onChange={(e) => setContentText(e.target.value)}
                  placeholder="Texte extrait automatiquement ou collé manuellement..."
                />
              </label>

              <label className="field-label">
                <span>Notes (optionnel)</span>
                <input
                  type="text"
                  className="field-input"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ex : Version orientée React / TypeScript"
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
