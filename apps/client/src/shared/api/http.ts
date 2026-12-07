import type { ApiErrorDto, AuthResponseDto } from '@chess/shared';

import { mockRefresh, mockRequest } from '@/shared/api/mock';
import { ru } from '@/shared/i18n';
import { API_BASE } from '@/shared/lib/constants';

const IS_MOCK = import.meta.env.VITE_MOCK === 'true';

let accessToken: string | null = null;
let refreshInFlight: Promise<AuthResponseDto | null> | null = null;

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export function getAccessToken(): string | null {
  return accessToken;
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly requestId?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  allowRetry = true,
): Promise<T> {
  if (IS_MOCK) {
    return mockRequest<T>(path);
  }
  const headers = new Headers(options.headers);
  if (typeof options.body === 'string') {
    headers.set('Content-Type', 'application/json');
  }
  if (accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
      credentials: 'include',
    });
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', ru.common.networkError);
  }

  if (response.status === 401 && allowRetry) {
    const session = await refreshSession();
    if (session) {
      return apiRequest<T>(path, options, false);
    }
  }

  if (!response.ok) {
    throw await parseError(response);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export async function apiRequestText(
  path: string,
  options: RequestInit = {},
  allowRetry = true,
): Promise<string> {
  const headers = new Headers(options.headers);
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
      credentials: 'include',
    });
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', ru.common.networkError);
  }

  if (response.status === 401 && allowRetry) {
    const session = await refreshSession();
    if (session) return apiRequestText(path, options, false);
  }
  if (!response.ok) throw await parseError(response);
  return response.text();
}

export function refreshSession(): Promise<AuthResponseDto | null> {
  if (IS_MOCK) {
    const data = mockRefresh();
    setAccessToken(data.accessToken);
    return Promise.resolve(data);
  }
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      try {
        const response = await fetch(`${API_BASE}/auth/refresh`, {
          method: 'POST',
          credentials: 'include',
        });

        if (!response.ok) {
          setAccessToken(null);
          return null;
        }

        const data = (await response.json()) as AuthResponseDto;
        setAccessToken(data.accessToken);
        return data;
      } catch {
        return null;
      } finally {
        refreshInFlight = null;
      }
    })();
  }

  return refreshInFlight;
}

async function parseError(response: Response): Promise<ApiError> {
  try {
    const body = (await response.json()) as ApiErrorDto;
    return new ApiError(
      response.status,
      body.code ?? 'ERROR',
      body.message ?? ru.common.unknownError,
      body.requestId,
    );
  } catch {
    return new ApiError(response.status, 'ERROR', ru.common.unknownError);
  }
}
