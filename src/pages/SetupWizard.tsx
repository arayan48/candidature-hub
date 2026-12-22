import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, FileText, KeyRound, LayoutDashboard } from 'lucide-react';
import { api } from '../api';
import { BrandLogo, Button, Field, inputClass } from '../components/ui';

export const SetupWizard: React.FC<{ onCompleted: () => void }> = ({ onCompleted }) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [weeklyGoal, setWeeklyGoal] = useState(5);
  const [followupDays, setFollowupDays] = useState(7);
  const [allowSignup, setAllowSignup] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const nextStep1 = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError('8 caractères minimum pour le mot de passe.');
      return;
    }
    if (password !== confirm) {
      setError('Les mots de passe ne correspondent pas.');
      return;
    }
    setStep(2);
  };

  const finish = async () => {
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
      setError(err instanceof Error ? err.message : 'Erreur de configuration');
      setStep(1);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-zinc-50 p-6 dark:bg-zinc-950">
      <div className="w-full max-w-lg rounded-xl border border-zinc-200 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center justify-between border-b border-zinc-200 pb-4 mb-5 dark:border-zinc-800">
          <BrandLogo size={32} />
          <ol className="flex items-center gap-3 text-xs text-zinc-500 dark:text-zinc-400">
            <li className={step === 1 ? 'font-semibold text-blue-600 dark:text-blue-400' : ''}>
              1. Admin
            </li>
            <li className={step === 2 ? 'font-semibold text-blue-600 dark:text-blue-400' : ''}>
              2. Préférences
            </li>
            <li className={step === 3 ? 'font-semibold text-blue-600 dark:text-blue-400' : ''}>
              3. Prise en main
            </li>
          </ol>
        </div>

        {step === 1 && (
          <form onSubmit={nextStep1} className="space-y-4">
            <h1 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Compte administrateur
            </h1>
            <Field label="Nom ou pseudo">
              <input
                className={inputClass}
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                minLength={2}
                autoFocus
              />
            </Field>
            <Field label="Adresse e-mail">
              <input
                type="email"
                className={inputClass}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </Field>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Mot de passe">
                <input
                  type="password"
                  className={inputClass}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  minLength={8}
                  required
                />
              </Field>
              <Field label="Confirmation">
                <input
                  type="password"
                  className={inputClass}
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  minLength={8}
                  required
                />
              </Field>
            </div>
            {error && (
              <div className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-500/15 dark:text-red-300">
                {error}
              </div>
            )}
            <div className="flex justify-end pt-2">
              <Button type="submit" variant="primary">
                Suivant
                <ArrowRight size={14} />
              </Button>
            </div>
          </form>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <h1 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Préférences
            </h1>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Objectif / semaine">
                <input
                  type="number"
                  className={inputClass}
                  value={weeklyGoal}
                  onChange={(e) => setWeeklyGoal(Number(e.target.value))}
                  min={1}
                  max={100}
                />
              </Field>
              <Field label="Rappel relance (jours)">
                <input
                  type="number"
                  className={inputClass}
                  value={followupDays}
                  onChange={(e) => setFollowupDays(Number(e.target.value))}
                  min={1}
                  max={60}
                />
              </Field>
            </div>

            <label className="flex items-center gap-2.5 rounded-md border border-zinc-200 px-3 py-2.5 text-[13px] text-zinc-700 cursor-pointer dark:border-zinc-800 dark:text-zinc-300">
              <input
                type="checkbox"
                checked={allowSignup}
                onChange={(e) => setAllowSignup(e.target.checked)}
                className="accent-blue-600"
              />
              <span>Autoriser d’autres utilisateurs à créer un compte</span>
            </label>

            <div className="flex justify-between pt-2">
              <Button onClick={() => setStep(1)}>
                <ArrowLeft size={14} />
                Retour
              </Button>
              <Button variant="primary" onClick={() => setStep(3)}>
                Suivant
                <ArrowRight size={14} />
              </Button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <h1 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Prise en main
            </h1>
            <div className="divide-y divide-zinc-200 rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
              <div className="flex items-start gap-3 p-3.5">
                <LayoutDashboard size={17} className="mt-0.5 shrink-0 text-blue-600 dark:text-blue-400" />
                <div>
                  <div className="text-[13px] font-medium text-zinc-900 dark:text-zinc-100">
                    Candidatures, Kanban & Agenda
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400">
                    Suis tes offres (alternance, stage, job étudiant), relances et entretiens avec export .ics.
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-3 p-3.5">
                <FileText size={17} className="mt-0.5 shrink-0 text-blue-600 dark:text-blue-400" />
                <div>
                  <div className="text-[13px] font-medium text-zinc-900 dark:text-zinc-100">
                    Documents & Analyseur ATS
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400">
                    Archive tes CV et lettres, puis évalue leur adéquation face à chaque offre.
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-3 p-3.5">
                <KeyRound size={17} className="mt-0.5 shrink-0 text-blue-600 dark:text-blue-400" />
                <div>
                  <div className="text-[13px] font-medium text-zinc-900 dark:text-zinc-100">
                    Sécurité 2FA & Clés MCP
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400">
                    Active la double authentification dans Paramètres et gère tes tokens MCP avec permissions.
                  </div>
                </div>
              </div>
            </div>

            {error && (
              <div className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-500/15 dark:text-red-300">
                {error}
              </div>
            )}

            <div className="flex justify-between pt-2">
              <Button onClick={() => setStep(2)}>
                <ArrowLeft size={14} />
                Retour
              </Button>
              <Button variant="primary" disabled={submitting} onClick={() => void finish()}>
                <Check size={14} />
                {submitting ? 'Création...' : 'Terminer'}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
