export type ApplicationCategory = 'alternance' | 'stage' | 'job_etudiant';
export type CvCategory = ApplicationCategory | 'general';
export type ApplicationStatus =
  | 'a_postuler'
  | 'postule'
  | 'entretien'
  | 'positif'
  | 'negatif'
  | 'sans_reponse';

export type McpScope =
  | 'read:applications'
  | 'write:applications'
  | 'read:cvs'
  | 'write:cvs'
  | 'run:ats';

export interface SavedCv {
  id: string;
  name: string;
  category: CvCategory;
  file_name: string | null;
  content_text: string;
  notes: string;
  usage_count: number;
  created_at: string;
  updated_at: string;
}

export interface Application {
  id: string;
  company: string;
  role: string;
  category: ApplicationCategory;
  status: ApplicationStatus;
  location: string;
  work_mode: string;
  url: string;
  applied_at: string | null;
  response_at: string | null;
  cv_id: string | null;
  cv_name?: string | null;
  ats_score: number | null;
  offer_text: string;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface DashboardStats {
  total: number;
  sent: number;
  responded: number;
  responseRate: number;
  cvCount: number;
  byCategory: Record<ApplicationCategory, number>;
  byStatus: Record<ApplicationStatus, number>;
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
  general: 'Général',
};

export const STATUS_LABELS: Record<ApplicationStatus, string> = {
  a_postuler: 'À postuler',
  postule: 'Postulé',
  entretien: 'Entretien',
  positif: 'Positif',
  negatif: 'Négatif',
  sans_reponse: 'Sans réponse',
};

export const SCOPE_META: { id: McpScope; label: string; desc: string }[] = [
  { id: 'read:applications', label: 'Lire les candidatures', desc: 'Consulter le tableau et les statistiques' },
  { id: 'write:applications', label: 'Modifier les candidatures', desc: 'Ajouter ou changer le statut d’une offre' },
  { id: 'read:cvs', label: 'Lire les CV', desc: 'Accéder aux CV sauvegardés en mémoire' },
  { id: 'write:cvs', label: 'Sauvegarder des CV', desc: 'Ajouter un CV dans la mémoire' },
  { id: 'run:ats', label: 'Lancer l’analyse ATS', desc: 'Calculer un score ATS sur un CV et une offre' },
];
