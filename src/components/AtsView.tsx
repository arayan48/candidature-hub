import React, { useEffect, useMemo, useState } from 'react';
import { Check, FileText, Gauge, Mail, Save } from 'lucide-react';
import { api } from '../api';
import { analyzeCv } from '../engine/atsAnalyzer';
import {
  getFilterModes,
  SAMPLE_COVER_LETTER,
  SAMPLE_CV,
  SAMPLE_OFFER,
} from '../engine/presets';
import type {
  DocumentType,
  FilterModeConfig,
  FilterModeId,
  HighlightLayers,
  ParsedDocument,
} from '../engine/types';
import type { Application, SavedCv } from '../types';
import { InputPanel } from './InputPanel';
import { CvVisualizer } from './CvVisualizer';
import { ScorePanel } from './ScorePanel';

interface AtsViewProps {
  cvs: SavedCv[];
  applications: Application[];
  initialCvId?: string | null;
  initialApplicationId?: string | null;
  onRefresh: () => Promise<void>;
}

type Screen = 'setup' | 'analyze';

export const AtsView: React.FC<AtsViewProps> = ({
  cvs,
  applications,
  initialCvId,
  initialApplicationId,
  onRefresh,
}) => {
  const [documentType, setDocumentType] = useState<DocumentType>('cv');
  const [screen, setScreen] = useState<Screen>('analyze');
  const [modeId, setModeId] = useState<FilterModeId>('standard');
  const [customConfigs, setCustomConfigs] = useState<Record<DocumentType, FilterModeConfig>>({
    cv: { ...getFilterModes('cv').custom },
    cover_letter: { ...getFilterModes('cover_letter').custom },
  });

  const [selectedCvId, setSelectedCvId] = useState<string>(initialCvId || '');
  const [selectedAppId, setSelectedAppId] = useState<string>(initialApplicationId || '');

  const [cvDoc, setCvDoc] = useState<ParsedDocument | null>(null);
  const [cvText, setCvText] = useState<string>(SAMPLE_CV);
  const [letterDoc, setLetterDoc] = useState<ParsedDocument | null>(null);
  const [letterText, setLetterText] = useState<string>(SAMPLE_COVER_LETTER);
  const [offerText, setOfferText] = useState<string>(SAMPLE_OFFER);
  const [focusedLine, setFocusedLine] = useState<number | null>(null);
  const [savedToast, setSavedToast] = useState<string | null>(null);

  const [layers, setLayers] = useState<HighlightLayers>({
    matchedKeywords: true,
    metrics: true,
    actionVerbs: false,
    warnings: true,
  });

  useEffect(() => {
    if (initialCvId) {
      const found = cvs.find((c) => c.id === initialCvId);
      if (found) {
        setSelectedCvId(found.id);
        setCvDoc(null);
        setCvText(found.content_text);
        setDocumentType('cv');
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
          const foundCv = cvs.find((c) => c.id === app.cv_id);
          if (foundCv) {
            setSelectedCvId(foundCv.id);
            setCvDoc(null);
            setCvText(foundCv.content_text);
          }
        }
      }
    }
  }, [initialApplicationId, applications, cvs]);

  const isLetter = documentType === 'cover_letter';
  const doc = isLetter ? letterDoc : cvDoc;
  const activeText = isLetter ? letterText : cvText;
  const modes = getFilterModes(documentType);
  const activeMode = modeId === 'custom' ? customConfigs[documentType] : modes[modeId];

  const analysis = useMemo(() => {
    if (!activeText.trim()) return null;
    return analyzeCv(activeText, offerText, activeMode, doc?.parseWarnings ?? [], documentType);
  }, [activeText, offerText, activeMode, doc, documentType]);

  const handleSelectSavedCv = (id: string) => {
    setSelectedCvId(id);
    const found = cvs.find((c) => c.id === id);
    if (found) {
      setCvDoc(null);
      setCvText(found.content_text);
      setDocumentType('cv');
    }
  };

  const handleSelectApplication = (id: string) => {
    setSelectedAppId(id);
    const app = applications.find((a) => a.id === id);
    if (app) {
      if (app.offer_text) setOfferText(app.offer_text);
      if (app.cv_id) {
        const foundCv = cvs.find((c) => c.id === app.cv_id);
        if (foundCv) {
          setSelectedCvId(foundCv.id);
          setCvDoc(null);
          setCvText(foundCv.content_text);
        }
      }
    }
  };

  const handleSaveScoreToApp = async () => {
    if (!selectedAppId || !analysis) return;
    await api.applications.update(selectedAppId, {
      ats_score: analysis.globalScore,
      cv_id: selectedCvId || undefined,
      offer_text: offerText,
    });
    await onRefresh();
    setSavedToast(`Score ${analysis.globalScore}/100 enregistré sur la candidature.`);
    window.setTimeout(() => setSavedToast(null), 3000);
  };

  const handleSaveCvToMemory = async () => {
    if (!cvText.trim()) return;
    const defaultName = cvDoc?.fileName?.replace(/\.(pdf|docx|txt)$/i, '') || 'Nouveau CV';
    const name = window.prompt('Nom de ce CV dans la mémoire :', defaultName);
    if (!name || !name.trim()) return;
    const created = await api.cvs.create({
      name: name.trim(),
      category: 'alternance',
      file_name: cvDoc?.fileName ?? null,
      content_text: cvText,
    });
    setSelectedCvId(created.id);
    await onRefresh();
    setSavedToast(`CV "${created.name}" sauvegardé en mémoire.`);
    window.setTimeout(() => setSavedToast(null), 3000);
  };

  const effectiveScreen: Screen = !analysis ? 'setup' : screen;

  return (
    <div className="ats-wrapper">
      <div className="ats-bridge-bar">
        <div className="ats-bridge-left">
          <div className="step-tabs" role="tablist">
            <button
              type="button"
              className={`step-tab ${effectiveScreen === 'setup' ? 'active' : ''}`}
              onClick={() => setScreen('setup')}
            >
              <FileText size={13} />
              1. {isLetter ? 'Lettre & Offre' : 'CV & Offre'}
            </button>
            <button
              type="button"
              className={`step-tab ${effectiveScreen === 'analyze' ? 'active' : ''}`}
              disabled={!analysis}
              onClick={() => setScreen('analyze')}
            >
              <Gauge size={13} />
              2. Score & Visuel
              {analysis && <span className="step-badge">{analysis.globalScore}</span>}
            </button>
          </div>

          <div className="step-tabs doc-switch" role="group" aria-label="Type de document">
            <button
              type="button"
              className={`step-tab doc-switch-btn ${!isLetter ? 'active' : ''}`}
              onClick={() => setDocumentType('cv')}
            >
              <FileText size={13} />
              CV
            </button>
            <button
              type="button"
              className={`step-tab doc-switch-btn ${isLetter ? 'active' : ''}`}
              onClick={() => setDocumentType('cover_letter')}
            >
              <Mail size={13} />
              Lettre
            </button>
          </div>
        </div>

        <div className="ats-bridge-right">
          <select
            className="field-select field-select-sm"
            value={selectedCvId}
            onChange={(e) => handleSelectSavedCv(e.target.value)}
            aria-label="Charger un CV sauvegardé"
          >
            <option value="">CV en mémoire...</option>
            {cvs.map((cv) => (
              <option key={cv.id} value={cv.id}>
                {cv.name}
              </option>
            ))}
          </select>

          <select
            className="field-select field-select-sm"
            value={selectedAppId}
            onChange={(e) => handleSelectApplication(e.target.value)}
            aria-label="Lier à une candidature"
          >
            <option value="">Offre du tableau...</option>
            {applications.map((a) => (
              <option key={a.id} value={a.id}>
                {a.company} — {a.role}
              </option>
            ))}
          </select>

          {!isLetter && (
            <button
              type="button"
              className="btn-secondary btn-sm"
              onClick={handleSaveCvToMemory}
              title="Sauvegarder ce CV en mémoire"
            >
              <Save size={13} />
              Sauver CV
            </button>
          )}

          {selectedAppId && analysis && (
            <button
              type="button"
              className="btn-primary btn-sm"
              onClick={handleSaveScoreToApp}
            >
              <Check size={13} />
              Sauver score ({analysis.globalScore})
            </button>
          )}
        </div>
      </div>

      {savedToast && <div className="toast-banner">{savedToast}</div>}

      <div className="workspace">
        {effectiveScreen === 'setup' ? (
          <InputPanel
            documentType={documentType}
            cvText={activeText}
            offerText={offerText}
            doc={doc}
            onCvTextChange={(t) => {
              if (isLetter) setLetterText(t);
              else setCvText(t);
            }}
            onOfferTextChange={setOfferText}
            onDocLoaded={(loaded) => {
              if (isLetter) {
                setLetterDoc(loaded);
                setLetterText(loaded.text);
              } else {
                setCvDoc(loaded);
                setCvText(loaded.text);
              }
            }}
            onClearDoc={() => {
              if (isLetter) setLetterDoc(null);
              else setCvDoc(null);
            }}
            onLoadSample={() => {
              if (isLetter) {
                setLetterDoc(null);
                setLetterText(SAMPLE_COVER_LETTER);
              } else {
                setCvDoc(null);
                setCvText(SAMPLE_CV);
              }
              setOfferText(SAMPLE_OFFER);
            }}
            onAnalyze={() => setScreen('analyze')}
          />
        ) : (
          analysis && (
            <div className="analysis-workspace">
              <CvVisualizer
                cvText={activeText}
                doc={doc}
                analysis={analysis}
                layers={layers}
                focusedLine={focusedLine}
                onToggleLayer={(layer) =>
                  setLayers((prev) => ({ ...prev, [layer]: !prev[layer] }))
                }
              />
              <ScorePanel
                analysis={analysis}
                modeId={modeId}
                activeMode={activeMode}
                onModeChange={setModeId}
                onCustomConfigChange={(patch) =>
                  setCustomConfigs((prev) => ({
                    ...prev,
                    [documentType]: { ...prev[documentType], ...patch },
                  }))
                }
                onFocusLine={(idx) => {
                  setFocusedLine(idx);
                  window.setTimeout(() => {
                    setFocusedLine((curr) => (curr === idx ? null : curr));
                  }, 2200);
                }}
              />
            </div>
          )
        )}
      </div>
    </div>
  );
};
