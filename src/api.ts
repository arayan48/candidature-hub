import type {
  AnalyticsData,
  Application,
  Contact,
  CoverLetter,
  Interview,
  McpAuditLog,
  McpScope,
  McpToken,
  SavedCv,
  SessionItem,
  UserProfile,
} from './types';

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Erreur HTTP ${res.status}`);
  }
  return data as T;
}

export const api = {
  auth: {
    status: () =>
      request<{
        authenticated: boolean;
        user: UserProfile | null;
        allowSignup: boolean;
        hasUsers: boolean;
        publicUrl: string;
        oauth: { google: boolean; github: boolean };
      }>('/api/auth/status'),
    setup: (payload: {
      name: string;
      email: string;
      password: string;
      weekly_goal: number;
      followup_days: number;
      allow_signup: boolean;
    }) =>
      request<{ user: UserProfile }>('/api/auth/setup', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    register: (payload: { name: string; email: string; password: string }) =>
      request<{ user: UserProfile }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    login: (payload: { email: string; password: string }) =>
      request<{ user?: UserProfile; requires2fa?: boolean; challengeToken?: string }>(
        '/api/auth/login',
        { method: 'POST', body: JSON.stringify(payload) }
      ),
    login2fa: (payload: { challengeToken: string; code: string }) =>
      request<{ user: UserProfile }>('/api/auth/login/2fa', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),
    updateProfile: (payload: { name?: string; weekly_goal?: number; followup_days?: number }) =>
      request<{ user: UserProfile }>('/api/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    changePassword: (payload: { current_password?: string; new_password: string }) =>
      request<{ ok: boolean }>('/api/auth/password', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    setup2fa: () =>
      request<{ secret: string; uri: string; qrDataUrl: string }>('/api/auth/2fa/setup', {
        method: 'POST',
      }),
    enable2fa: (code: string) =>
      request<{ ok: boolean; backupCodes: string[] }>('/api/auth/2fa/enable', {
        method: 'POST',
        body: JSON.stringify({ code }),
      }),
    disable2fa: (code: string) =>
      request<{ ok: boolean }>('/api/auth/2fa/disable', {
        method: 'POST',
        body: JSON.stringify({ code }),
      }),
    sessions: () => request<{ items: SessionItem[]; currentSessionId: string }>('/api/auth/sessions'),
    revokeSession: (id: string) =>
      request<{ ok: boolean }>(`/api/auth/sessions/${id}`, { method: 'DELETE' }),
    unlinkOAuth: (provider: 'google' | 'github') =>
      request<{ ok: boolean }>(`/api/auth/oauth/${provider}`, { method: 'DELETE' }),
  },

  applications: {
    analytics: () => request<AnalyticsData>('/api/applications/analytics'),
    list: () => request<{ items: Application[] }>('/api/applications'),
    get: (id: string) => request<Application>(`/api/applications/${id}`),
    create: (payload: Partial<Application>) =>
      request<Application>('/api/applications', { method: 'POST', body: JSON.stringify(payload) }),
    update: (id: string, payload: Partial<Application>) =>
      request<Application>(`/api/applications/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    markFollowup: (id: string, nextDays?: number) =>
      request<Application>(`/api/applications/${id}/followup`, {
        method: 'POST',
        body: JSON.stringify({ next_days: nextDays }),
      }),
    delete: (id: string) =>
      request<{ ok: boolean }>(`/api/applications/${id}`, { method: 'DELETE' }),
    addContact: (appId: string, payload: Partial<Contact>) =>
      request<Contact>(`/api/applications/${appId}/contacts`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    deleteContact: (appId: string, contactId: string) =>
      request<{ ok: boolean }>(`/api/applications/${appId}/contacts/${contactId}`, {
        method: 'DELETE',
      }),
  },

  interviews: {
    list: () => request<{ items: Interview[] }>('/api/interviews'),
    create: (payload: {
      application_id: string;
      title: string;
      interview_type: Interview['interview_type'];
      scheduled_at: string;
      duration_min: number;
      location_or_link?: string;
      prep_notes?: string;
    }) => request<Interview>('/api/interviews', { method: 'POST', body: JSON.stringify(payload) }),
    update: (id: string, payload: Partial<Omit<Interview, 'completed'>> & { completed?: boolean }) =>
      request<Interview>(`/api/interviews/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    delete: (id: string) => request<{ ok: boolean }>(`/api/interviews/${id}`, { method: 'DELETE' }),
  },

  cvs: {
    list: () => request<{ items: SavedCv[] }>('/api/cvs'),
    create: (payload: {
      name: string;
      category: SavedCv['category'];
      version?: string;
      tags?: string;
      file_name?: string | null;
      content_text: string;
      notes?: string;
    }) => request<SavedCv>('/api/cvs', { method: 'POST', body: JSON.stringify(payload) }),
    delete: (id: string) => request<{ ok: boolean }>(`/api/cvs/${id}`, { method: 'DELETE' }),
  },

  letters: {
    list: () => request<{ items: CoverLetter[] }>('/api/letters'),
    create: (payload: {
      name: string;
      category: CoverLetter['category'];
      content_text: string;
      notes?: string;
    }) => request<CoverLetter>('/api/letters', { method: 'POST', body: JSON.stringify(payload) }),
    delete: (id: string) => request<{ ok: boolean }>(`/api/letters/${id}`, { method: 'DELETE' }),
  },

  tokens: {
    list: () => request<{ items: McpToken[] }>('/api/tokens'),
    create: (payload: { name: string; scopes: McpScope[]; expires_in_days: number | null }) =>
      request<{ token: McpToken; secret: string }>('/api/tokens', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    revoke: (id: string) =>
      request<{ ok: boolean }>(`/api/tokens/${id}/revoke`, { method: 'POST' }),
    delete: (id: string) => request<{ ok: boolean }>(`/api/tokens/${id}`, { method: 'DELETE' }),
    audit: () => request<{ items: McpAuditLog[] }>('/api/tokens/audit?limit=40'),
  },

  admin: {
    overview: () =>
      request<{
        allowSignup: boolean;
        totals: {
          users: number;
          applications: number;
          cvs: number;
          activeTokens: number;
          dbSizeBytes: number;
        };
        users: {
          id: string;
          name: string;
          email: string;
          role: 'admin' | 'user';
          totp_enabled: number;
          applications_count: number;
          cvs_count: number;
          sessions_count: number;
          created_at: string;
        }[];
      }>('/api/admin/overview'),
    updateSettings: (allow_signup: boolean) =>
      request<{ ok: boolean; allowSignup: boolean }>('/api/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify({ allow_signup }),
      }),
    setUserRole: (id: string, role: 'admin' | 'user') =>
      request<{ ok: boolean }>(`/api/admin/users/${id}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      }),
    deleteUser: (id: string) =>
      request<{ ok: boolean }>(`/api/admin/users/${id}`, { method: 'DELETE' }),
  },
};
