import type { ApiErrorResponse, ApiSuccessResponse } from '@/types/api';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, '') || 'http://localhost:5001/api/v1';

const SESSION_ID_KEY = 'farmtry_session_id';

const TECHNICAL_ERROR_PATTERNS = [
  /localhost/i,
  /127\.0\.0\.1/i,
  /https?:\/\//i,
  /\/api\//i,
  /\bAPI\b/,
  /ECONN/i,
  /ENOTFOUND/i,
  /Mongo/i,
  /Mongoose/i,
  /ObjectId/i,
  /Cast to/i,
  /Internal Server Error/i,
  /Request failed with status/i,
  /Failed to fetch/i,
  /NetworkError/i,
  /Load failed/i,
  /TypeError/i,
  /SyntaxError/i,
  /\bat\s+[\w.$]+\s*\(/,
];

export function sanitizeClientMessage(
  raw: string | undefined | null,
  fallback = "We couldn't complete your request right now. Please try again shortly.",
): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return fallback;
  if (TECHNICAL_ERROR_PATTERNS.some((pattern) => pattern.test(trimmed))) {
    return fallback;
  }
  return trimmed;
}

export function getSoftErrorMessage(
  error: unknown,
  fallback = "We couldn't complete that right now. Please try again shortly.",
): string {
  if (error instanceof ApiClientError) {
    if (error.status >= 500 || error.status === 0) {
      return sanitizeClientMessage(error.message, fallback);
    }
    return sanitizeClientMessage(error.message, fallback);
  }
  if (error instanceof Error) {
    return sanitizeClientMessage(error.message, fallback);
  }
  return fallback;
}

export class ApiClientError extends Error {
  status: number;
  code: string;
  details?: Array<{ field?: string; message: string }>;

  constructor(
    message: string,
    status: number,
    code = 'UNKNOWN_ERROR',
    details?: Array<{ field?: string; message: string }>,
  ) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function getStoredSessionId(): string | null {
  try {
    return sessionStorage.getItem(SESSION_ID_KEY);
  } catch {
    return null;
  }
}

export function setStoredSessionId(sessionId: string | null): void {
  try {
    if (sessionId) {
      sessionStorage.setItem(SESSION_ID_KEY, sessionId);
    } else {
      sessionStorage.removeItem(SESSION_ID_KEY);
    }
  } catch {
    // Ignore storage errors in restricted environments
  }
}

let refreshPromise: Promise<boolean> | null = null;

async function attemptTokenRefresh(): Promise<boolean> {
  if (!refreshPromise) {
    refreshPromise = fetch(`${API_BASE_URL}/auth/refresh-token`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'x-client-type': 'web',
      },
    })
      .then((res) => res.ok)
      .catch(() => false)
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

export interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined | null>;
  skipAuthRefresh?: boolean;
}

function buildUrl(path: string, query?: RequestOptions['query']): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = new URL(`${API_BASE_URL}${normalizedPath}`);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== '') {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<ApiSuccessResponse<T>> {
  const { body, query, skipAuthRefresh = false, headers, ...rest } = options;

  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  const requestHeaders = new Headers(headers);
  requestHeaders.set('x-client-type', 'web');
  if (!isFormData && body !== undefined && !requestHeaders.has('Content-Type')) {
    requestHeaders.set('Content-Type', 'application/json');
  }

  const doFetch = () =>
    fetch(buildUrl(path, query), {
      ...rest,
      credentials: 'include',
      headers: requestHeaders,
      body: isFormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
    });

  let response: Response;
  try {
    response = await doFetch();
  } catch {
    throw new ApiClientError(
      "We're having trouble connecting right now. Please check your connection and try again.",
      0,
      'NETWORK_ERROR',
    );
  }

  if (
    response.status === 401 &&
    !skipAuthRefresh &&
    !path.startsWith('/auth/login') &&
    !path.startsWith('/auth/refresh-token')
  ) {
    const refreshed = await attemptTokenRefresh();
    if (refreshed) {
      try {
        response = await doFetch();
      } catch {
        throw new ApiClientError(
          "We're having trouble connecting right now. Please check your connection and try again.",
          0,
          'NETWORK_ERROR',
        );
      }
    }
  }

  const contentType = response.headers.get('content-type') || '';
  const payload = contentType.includes('application/json')
    ? await response.json().catch(() => null)
    : null;

  if (!response.ok) {
    const errPayload = payload as ApiErrorResponse | null;
    const isServerError = response.status >= 500;
    const fallbackMessage = isServerError
      ? "Something went wrong on our end. Please try again in a moment."
      : 'Please check your details and try again.';
    const friendlyMessage = isServerError
      ? fallbackMessage
      : sanitizeClientMessage(errPayload?.message, fallbackMessage);

    throw new ApiClientError(
      friendlyMessage,
      response.status,
      errPayload?.error?.code || 'HTTP_ERROR',
      errPayload?.error?.details,
    );
  }

  return payload as ApiSuccessResponse<T>;
}

export const api = {
  get: <T>(path: string, options?: Omit<RequestOptions, 'method' | 'body'>) =>
    apiRequest<T>(path, { ...options, method: 'GET' }),
  post: <T>(path: string, body?: unknown, options?: Omit<RequestOptions, 'method' | 'body'>) =>
    apiRequest<T>(path, { ...options, method: 'POST', body }),
  patch: <T>(path: string, body?: unknown, options?: Omit<RequestOptions, 'method' | 'body'>) =>
    apiRequest<T>(path, { ...options, method: 'PATCH', body }),
  delete: <T>(path: string, options?: Omit<RequestOptions, 'method'>) =>
    apiRequest<T>(path, { ...options, method: 'DELETE' }),
};

export async function downloadExcel(path: string, fallbackFilename: string): Promise<void> {
  let response: Response;
  try {
    response = await fetch(buildUrl(path), {
      method: 'GET',
      credentials: 'include',
      headers: { 'x-client-type': 'web' },
    });
  } catch {
    throw new ApiClientError(
      "We're having trouble connecting right now. Please try again shortly.",
      0,
      'NETWORK_ERROR',
    );
  }

  if (!response.ok) {
    throw new ApiClientError(
      'We could not prepare your export right now. Please try again shortly.',
      response.status,
    );
  }

  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = fallbackFilename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(objectUrl);
}
