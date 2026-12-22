export type ApplicationCategory = 'alternance' | 'stage' | 'job_etudiant' | 'cdi_cdd';
export type CvCategory = ApplicationCategory | 'general';
export type ApplicationPriority = 'haute' | 'normale' | 'basse';
export type ApplicationStatus =
  | 'a_postuler'
  | 'postule'
  | 'relance'
  | 'entretien_rh'
  | 'entretien_tech'
  | 'positif'
  | 'negatif'
  | 'sans_reponse';

export type McpScope =
  | 'read:applications'
  | 'write:applications'
  | 'read:cvs'
  | 'write:cvs'
  | 'read:letters'
  | 'write:letters'
  | 'read:interviews'
  | 'write:interviews'
  | 'run:ats';

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  avatar_url: string | null;
  role: 'admin' | 'user';
  has_password: boolean;
  weekly_goal: number;
  followup_days: number;
  totp_enabled: boolean;
  oauth_providers: { provider: 'google' | 'github'; provider_email: string | null; created_at: string }[];
  created_at: string;
}

export interface SessionItem {
  id: string;
  user_agent: string;
  ip_address: string;
  created_at: string;
  last_seen_at: string;
  expires_at: string;
}

export interface ChecklistItem {
  id: string;
  label: string;
  done: boolean;
}

export interface Contact {
  id: string;
  application_id: string;
  name: string;
  role: string;
  email: string;
  phone: string;
  linkedin: string;
  notes: string;
  created_at: string;
}

export interface Interview {
  id: string;
  application_id: string;
  company?: string;
  role?: string;
  category?: ApplicationCategory;
  title: string;
  interview_type: 'rh' | 'technique' | 'manager' | 'test' | 'autre';
  scheduled_at: string;
  duration_min: number;
  location_or_link: string;
  prep_notes: string;
  feedback: string;
  completed: number;
  created_at: string;
}

export interface TimelineEvent {
  id: string;
  application_id: string;
  event_type: string;
  label: string;
  created_at: string;
}

export interface Application {
  id: string;
  company: string;
  role: string;
  category: ApplicationCategory;
  status: ApplicationStatus;
  priority: ApplicationPriority;
  location: string;
  work_mode: string;
  salary: string;
  rhythm: string;
  start_date: string;
  url: string;
  applied_at: string | null;
  response_at: string | null;
  next_followup_at: string | null;
  followup_count: number;
  cv_id: string | null;
  cv_name?: string | null;
  letter_id: string | null;
  letter_name?: string | null;
  ats_score: number | null;
  offer_text: string;
  notes: string;
  checklist: ChecklistItem[];
  contacts?: Contact[];
  interviews?: Interview[];
  timeline?: TimelineEvent[];
  created_at: string;
  updated_at: string;
}

export interface SavedCv {
  id: string;
  name: string;
  category: CvCategory;
  version: string;
  tags: string;
  file_name: string | null;
  content_text: string;
  notes: string;
  usage_count: number;
  success_count: number;
  created_at: string;
  updated_at: string;
}

export interface CoverLetter {
  id: string;
  name: string;
  category: CvCategory;
  content_text: string;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface AnalyticsData {
  total: number;
  sent: number;
  responded: number;
  interviewsCount: number;
  responseRate: number;
  interviewRate: number;
  followupsDue: number;
  upcomingInterviews: number;
  thisWeekCount: number;
  weeklyGoal: number;
  followupDays: number;
  cvCount: number;
  letterCount: number;
  avgAtsPositive: number | null;
  avgAtsNegative: number | null;
  byCategory: Record<ApplicationCategory, number>;
  byStatus: Record<ApplicationStatus, number>;
  weeklyActivity: { label: string; start: string; count: number }[];
  cvPerformance: {
    id: string;
    name: string;
    category: CvCategory;
    sent: number;
    interviewsOrOffers: number;
    conversionRate: number;
    avgAts: number | null;
  }[];
}

export interface McpToken {
  id: string;
  name: string;
  token_prefix: string;
  scopes: McpScope[];
  created_at: string;
  expires_at: string | null;
  last_used_at: string | null;
  revoked_at: string | null;
}

export interface McpAuditLog {
  id: string;
  token_id: string | null;
  token_name: string;
  tool_name: string;
  status: 'ok' | 'denied' | 'error';
  summary: string;
  created_at: string;
}

export const CATEGORY_LABELS: Record<CvCategory, string> = {
  alternance: 'Alternance',
  stage: 'Stage',
  job_etudiant: 'Job étudiant',
  cdi_cdd: 'CDI / CDD',
  general: 'Général',
};

export const STATUS_LABELS: Record<ApplicationStatus, string> = {
  a_postuler: 'À postuler',
  postule: 'Postulé',
  relance: 'Relancé',
  entretien_rh: 'Entretien RH',
  entretien_tech: 'Technique',
  positif: 'Positif',
  negatif: 'Négatif',
  sans_reponse: 'Sans réponse',
};

export const PRIORITY_LABELS: Record<ApplicationPriority, string> = {
  haute: 'Haute',
  normale: 'Normale',
  basse: 'Basse',
};

export const INTERVIEW_TYPE_LABELS: Record<Interview['interview_type'], string> = {
  rh: 'RH',
  technique: 'Technique',
  manager: 'Manager',
  test: 'Test',
  autre: 'Autre',
};

export const SCOPE_LABELS: { id: McpScope; label: string }[] = [
  { id: 'read:applications', label: 'Candidatures (lecture)' },
  { id: 'write:applications', label: 'Candidatures (écriture)' },
  { id: 'read:cvs', label: 'CV (lecture)' },
  { id: 'write:cvs', label: 'CV (écriture)' },
  { id: 'read:letters', label: 'Lettres (lecture)' },
  { id: 'write:letters', label: 'Lettres (écriture)' },
  { id: 'read:interviews', label: 'Entretiens (lecture)' },
  { id: 'write:interviews', label: 'Entretiens (écriture)' },
  { id: 'run:ats', label: 'Analyse ATS' },
];

export const EMAIL_TEMPLATES: { id: string; title: string; subject: string; body: string }[] = [
  {
    id: 'relance_j7',
    title: 'Relance candidature (J+7)',
    subject: 'Suivi de ma candidature — {{poste}}',
    body: `Bonjour,\n\nJe me permets de revenir vers vous suite à ma candidature envoyée récemment pour le poste de {{poste}} au sein de {{entreprise}}.\n\nToujours très intéressé par cette opportunité, je reste à votre disposition pour un échange ou pour vous transmettre tout complément d'information.\n\nCordialement,\n{{nom}}`,
  },
  {
    id: 'remerciement',
    title: 'Remerciement après entretien',
    subject: 'Suite à notre entretien — {{poste}}',
    body: `Bonjour,\n\nJe vous remercie pour le temps accordé lors de notre échange au sujet du poste de {{poste}} chez {{entreprise}}.\n\nNotre discussion a confirmé mon intérêt pour vos projets et mon envie de rejoindre l'équipe. Je reste disponible pour la suite du processus.\n\nBien cordialement,\n{{nom}}`,
  },
  {
    id: 'spontanee',
    title: 'Candidature spontanée',
    subject: 'Candidature {{type}} — {{poste}}',
    body: `Bonjour,\n\nJe recherche actuellement un(e) {{type}} en tant que {{poste}} et les activités de {{entreprise}} ont particulièrement retenu mon attention.\n\nVous trouverez mon CV en pièce jointe. Je serais ravi d'échanger avec vous sur mes compétences et ce que je peux apporter à votre équipe.\n\nCordialement,\n{{nom}}`,
  },
  {
    id: 'reponse_refus',
    title: 'Réponse suite à un refus',
    subject: 'Re : Candidature {{poste}}',
    body: `Bonjour,\n\nJe vous remercie pour votre retour concernant le poste de {{poste}}.\n\nMême si l'issue n'est pas favorable cette fois-ci, je reste attentif aux prochaines opportunités chez {{entreprise}} et serais ravi si vous acceptiez de me partager un bref retour sur mon profil.\n\nBonne continuation,\n{{nom}}`,
  },
];

export function formatParisDate(iso: string | null, withTime = true): string {
  if (!iso) return '—';
  return new Intl.DateTimeFormat('fr-FR', {
    timeZone: 'Europe/Paris',
    dateStyle: 'short',
    ...(withTime ? { timeStyle: 'short' } : {}),
  }).format(new Date(iso));
}
