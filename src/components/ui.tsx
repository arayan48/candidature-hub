import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import type { ApplicationStatus, CvCategory } from '../types';

export const BrandLogo: React.FC<{ size?: number }> = ({ size = 28 }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
    <rect width="64" height="64" rx="14" fill="#2563EB" />
    <rect x="14" y="15" width="36" height="34" rx="6" stroke="#FFFFFF" strokeWidth="3.2" />
    <path d="M22 26H42" stroke="#BFDBFE" strokeWidth="3.2" strokeLinecap="round" />
    <path d="M22 35H30" stroke="#BFDBFE" strokeWidth="3.2" strokeLinecap="round" />
    <path
      d="M35 37L39 41L46 32"
      stroke="#FFFFFF"
      strokeWidth="3.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const BTN_VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'bg-blue-600 text-white border border-blue-600 hover:bg-blue-700 hover:border-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500',
  secondary:
    'bg-white text-zinc-900 border border-zinc-200 hover:bg-zinc-50 hover:border-zinc-300 dark:bg-zinc-900 dark:text-zinc-100 dark:border-zinc-800 dark:hover:bg-zinc-800',
  ghost:
    'bg-transparent text-zinc-600 border border-transparent hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100',
  danger:
    'bg-red-600 text-white border border-red-600 hover:bg-red-700 dark:bg-red-600 dark:hover:bg-red-500',
};

const BTN_SIZES: Record<ButtonSize, string> = {
  sm: 'h-8 px-2.5 text-xs gap-1.5',
  md: 'h-9 px-3.5 text-[13px] gap-2',
};

export const Button: React.FC<ButtonProps> = ({
  variant = 'secondary',
  size = 'md',
  className = '',
  type = 'button',
  ...rest
}) => (
  <button
    type={type}
    className={`inline-flex items-center justify-center rounded-md font-medium whitespace-nowrap cursor-pointer select-none transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-50 disabled:pointer-events-none ${BTN_VARIANTS[variant]} ${BTN_SIZES[size]} ${className}`}
    {...rest}
  />
);

export const inputClass =
  'w-full h-9 rounded-md border border-zinc-200 bg-white px-3 text-[13px] text-zinc-900 outline-none transition-[border-color,box-shadow] duration-150 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 disabled:opacity-55 disabled:cursor-not-allowed dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-blue-500';

export const selectClass =
  'h-9 rounded-md border border-zinc-200 bg-white px-2.5 text-[13px] leading-none text-zinc-900 outline-none transition-[border-color,box-shadow] duration-150 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-blue-500';

export const selectSmClass =
  'h-8 rounded-md border border-zinc-200 bg-white px-2.5 text-xs leading-none text-zinc-900 outline-none transition-[border-color,box-shadow] duration-150 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-blue-500';

export const textareaClass =
  'w-full rounded-md border border-zinc-200 bg-white px-3 py-2 text-[13px] text-zinc-900 outline-none transition-[border-color,box-shadow] duration-150 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 resize-y dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-blue-500';

export const Field: React.FC<{ label: string; children: React.ReactNode }> = ({
  label,
  children,
}) => (
  <label className="flex flex-col gap-1.5">
    <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">{label}</span>
    {children}
  </label>
);

const STATUS_STYLE: Record<ApplicationStatus, string> = {
  a_postuler: 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
  postule: 'bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300',
  relance: 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300',
  entretien_rh: 'bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
  entretien_tech: 'bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
  positif: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300',
  negatif: 'bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-300',
  sans_reponse: 'bg-zinc-100 text-zinc-500 dark:bg-zinc-800/80 dark:text-zinc-400',
};

const CAT_STYLE: Record<CvCategory, string> = {
  alternance: 'bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300',
  stage: 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300',
  job_etudiant: 'bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
  cdi_cdd: 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
  general: 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
};

export function statusClass(s: ApplicationStatus): string {
  return STATUS_STYLE[s];
}

export function categoryClass(c: CvCategory): string {
  return CAT_STYLE[c];
}

export const Modal: React.FC<{
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: string;
}> = ({ open, title, onClose, children, maxWidth = 'max-w-2xl' }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 anim-fade"
      onClick={onClose}
    >
      <div
        className={`w-full ${maxWidth} max-h-[90vh] flex flex-col rounded-xl border border-zinc-200 bg-white shadow-xl anim-modal dark:border-zinc-800 dark:bg-zinc-900`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-3.5 dark:border-zinc-800">
          <h3 className="text-[15px] font-semibold text-zinc-900 dark:text-zinc-100">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
  );
};

export const PageHeader: React.FC<{
  title: string;
  left?: React.ReactNode;
  right?: React.ReactNode;
}> = ({ title, left, right }) => (
  <header className="sticky top-0 z-20 flex min-h-14 items-center justify-between gap-4 border-b border-zinc-200 bg-white/95 px-6 py-2.5 backdrop-blur-xs dark:border-zinc-800 dark:bg-zinc-950/95">
    <div className="flex items-center gap-3 min-w-0">
      <h1 className="text-[15px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 truncate">
        {title}
      </h1>
      {left}
    </div>
    {right && <div className="flex items-center gap-2 shrink-0">{right}</div>}
  </header>
);

export const SkeletonPage: React.FC = () => (
  <div className="p-6 space-y-4">
    <div className="h-7 w-48 rounded bg-zinc-200/70 dark:bg-zinc-800 animate-pulse" />
    <div className="h-10 w-full rounded bg-zinc-200/50 dark:bg-zinc-800/70 animate-pulse" />
    <div className="h-44 w-full rounded-lg bg-zinc-200/40 dark:bg-zinc-800/50 animate-pulse" />
  </div>
);
