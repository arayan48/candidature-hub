import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, FileText, KeyRound, LayoutDashboard } from 'lucide-react';
import { api } from '../api';
import { BrandLogo } from './BrandLogo';

interface SetupWizardProps {
  onCompleted: () => void;
}

export const SetupWizard: React.FC<SetupWizardProps> = ({ onCompleted }) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [weeklyGoal, setWeeklyGoal] = useState(5);
  const [followupDays, setFollowupDays] = useState(7);
  const [allowSignup, setAllowSignup] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleNextStep1 = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError('Le mot de passe doit contenir au moins 8 caractères.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Les deux mots de passe ne correspondent pas.');
      return;
    }
    setStep(2);
  };

  const handleFinish = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await api.auth.setup({
        name,
        email,
        password,
        weekly_goal: weeklyGoal,
        followup_days: followupDays,
        allow_signup: allowSignup,
      });
      onCompleted();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la configuration');
      setStep(1);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-shell">
      <div className="wizard-card">
        <div className="wizard-head">
          <BrandLogo size={34} />
          <div className="wizard-steps">
            <span className={`wizard-step ${step >= 1 ? 'active' : ''}`}>1. Compte admin</span>
            <span className={`wizard-step ${step >= 2 ? 'active' : ''}`}>2. Préférences</span>
            <span className={`wizard-step ${step >= 3 ? 'active' : ''}`}>3. Prise en main</span>
          </div>
        </div>

        {step === 1 && (
          <form className="auth-form" onSubmit={handleNextStep1}>
            <h2 className="wizard-title">Configuration initiale</h2>
            <label className="field-label">
              <span>Nom ou pseudo</span>
              <input
                type="text"
                className="field-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                minLength={2}
                autoFocus
              />
            </label>
            <label className="field-label">
              <span>Adresse e-mail</span>
              <input
                type="email"
                className="field-input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </label>
            <div className="form-grid-2">
              <label className="field-label">
                <span>Mot de passe</span>
                <input
                  type="password"
                  className="field-input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  minLength={8}
                  required
                />
              </label>
              <label className="field-label">
                <span>Confirmation</span>
                <input
                  type="password"
                  className="field-input"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  minLength={8}
                  required
                />
              </label>
            </div>
            {error && <div className="alert-error">{error}</div>}
            <div className="modal-foot">
              <button type="submit" className="btn-primary">
                Suivant
                <ArrowRight size={14} />
              </button>
            </div>
          </form>
        )}

        {step === 2 && (
          <div className="auth-form">
            <h2 className="wizard-title">Préférences de l’espace</h2>
            <div className="form-grid-2">
              <label className="field-label">
                <span>Objectif candidatures / semaine</span>
                <input
                  type="number"
                  className="field-input"
                  value={weeklyGoal}
                  onChange={(e) => setWeeklyGoal(Number(e.target.value))}
                  min={1}
                  max={100}
                />
              </label>
              <label className="field-label">
                <span>Rappel de relance (jours)</span>
                <input
                  type="number"
                  className="field-input"
                  value={followupDays}
                  onChange={(e) => setFollowupDays(Number(e.target.value))}
                  min={1}
                  max={60}
                />
              </label>
            </div>

            <label className="scope-check">
              <input
                type="checkbox"
                checked={allowSignup}
                onChange={(e) => setAllowSignup(e.target.checked)}
              />
              <span>Autoriser d’autres utilisateurs à créer un compte sur cette instance</span>
            </label>

            <div className="modal-foot">
              <button type="button" className="btn-secondary" onClick={() => setStep(1)}>
                <ArrowLeft size={14} />
                Retour
              </button>
              <button type="button" className="btn-primary" onClick={() => setStep(3)}>
                Suivant
                <ArrowRight size={14} />
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="auth-form">
            <h2 className="wizard-title">Prise en main rapide</h2>

            <div className="tour-grid">
              <div className="tour-item">
                <LayoutDashboard size={18} className="tour-icon" />
                <div>
                  <div className="cell-company">Candidatures & Kanban</div>
                  <div className="cell-sub">
                    Ajoute tes offres (alternance, stage, job étudiant), suis les réponses, contacts et entretiens (.ics).
                  </div>
                </div>
              </div>

              <div className="tour-item">
                <FileText size={18} className="tour-icon" />
                <div>
                  <div className="cell-company">Documents & Analyseur ATS</div>
                  <div className="cell-sub">
                    Importe tes CV et lettres une fois, puis compare-les à chaque offre pour sauvegarder le score ATS.
                  </div>
                </div>
              </div>

              <div className="tour-item">
                <KeyRound size={18} className="tour-icon" />
                <div>
                  <div className="cell-company">Sécurité & MCP</div>
                  <div className="cell-sub">
                    Active la 2FA dans Paramètres et génère des clés MCP avec permissions si tu connectes un client externe.
                  </div>
                </div>
              </div>
            </div>

            {error && <div className="alert-error">{error}</div>}

            <div className="modal-foot">
              <button type="button" className="btn-secondary" onClick={() => setStep(2)}>
                <ArrowLeft size={14} />
                Retour
              </button>
              <button
                type="button"
                className="btn-primary"
                disabled={submitting}
                onClick={() => void handleFinish()}
              >
                <Check size={14} />
                {submitting ? 'Création...' : 'Terminer et ouvrir'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
