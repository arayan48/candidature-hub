import type {
  Application,
  DashboardStats,
  McpAuditLog,
  McpScope,
  McpToken,
  SavedCv,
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
      request<{ configured: boolean; authenticated: boolean; publicUrl: string }>(
        '/api/auth/status'
      ),
    setup: (password: string) =>
      request<{ ok: boolean }>('/api/auth/setup', {
        method: 'POST',
        body: JSON.stringify({ password }),
      }),
    login: (password: string) =>
      request<{ ok: boolean }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ password }),
      }),
    logout: () =>
      request<{ ok: boolean }>('/api/auth/logout', {
        method: 'POST',
      }),
  },

  applications: {
    stats: () => request<DashboardStats>('/api/applications/stats'),
    list: (params?: { category?: string; status?: string; q?: string }) => {
      const qs = new URLSearchParams();
      if (params?.category) qs.set('category', params.category);
      if (params?.status) qs.set('status', params.status);
      if (params?.q) qs.set('q', params.q);
      const suffix = qs.toString() ? `?${qs.toString()}` : '';
      return request<{ items: Application[] }>(`/api/applications${suffix}`);
    },
    create: (payload: Partial<Application>) =>
      request<Application>('/api/applications', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    update: (id: string, payload: Partial<Application>) =>
      request<Application>(`/api/applications/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    delete: (id: string) =>
      request<{ ok: boolean }>(`/api/applications/${id}`, {
        method: 'DELETE',
      }),
  },

  cvs: {
    list: () => request<{ items: SavedCv[] }>('/api/cvs'),
    create: (payload: {
      name: string;
      category: SavedCv['category'];
      file_name?: string | null;
      content_text: string;
      notes?: string;
    }) =>
      request<SavedCv>('/api/cvs', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    update: (id: string, payload: Partial<SavedCv>) =>
      request<SavedCv>(`/api/cvs/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    delete: (id: string) =>
      request<{ ok: boolean }>(`/api/cvs/${id}`, {
        method: 'DELETE',
      }),
  },

  tokens: {
    list: () => request<{ items: McpToken[] }>('/api/tokens'),
    create: (payload: { name: string; scopes: McpScope[]; expires_in_days: number | null }) =>
      request<{ token: McpToken; secret: string }>('/api/tokens', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    revoke: (id: string) =>
      request<{ ok: boolean }>(`/api/tokens/${id}/revoke`, {
        method: 'POST',
      }),
    delete: (id: string) =>
      request<{ ok: boolean }>(`/api/tokens/${id}`, {
        method: 'DELETE',
      }),
    audit: () => request<{ items: McpAuditLog[] }>('/api/tokens/audit?limit=40'),
  },
};
