// Thin wrapper around the REST API. Throws ApiError with the server's message
// so components can show a meaningful error.

import type {
  ActionType,
  Meta,
  Permit,
  PermitDetail,
  PermitInput,
  PermitStatus,
  Role,
} from './types';

export class ApiError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (body?.error) message = body.error;
      if (Array.isArray(body?.details)) message += `: ${body.details.join(' ')}`;
    } catch {
      // response had no JSON body
    }
    throw new ApiError(message, res.status);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export const api = {
  meta: () => request<Meta>('/meta'),

  listPermits: (status?: PermitStatus) =>
    request<Permit[]>(`/permits${status ? `?status=${status}` : ''}`),

  getPermit: (id: string, role: Role) =>
    request<PermitDetail>(`/permits/${id}?role=${role}`),

  createPermit: (input: PermitInput) =>
    request<Permit>('/permits', { method: 'POST', body: JSON.stringify(input) }),

  updatePermit: (id: string, input: PermitInput) =>
    request<Permit>(`/permits/${id}`, { method: 'PATCH', body: JSON.stringify(input) }),

  applyAction: (
    id: string,
    body: { action: ActionType; role: Role; actor: string; comment?: string },
  ) => request<PermitDetail>(`/permits/${id}/actions`, { method: 'POST', body: JSON.stringify(body) }),
};
