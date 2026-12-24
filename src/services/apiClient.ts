import { clearSession, getStoredToken } from './authStorage';

const DEFAULT_API_URL = 'http://localhost:3000';

function getBaseUrl(): string {
  const raw = process.env.EXPO_PUBLIC_API_URL?.trim();
  const base = raw && raw.length > 0 ? raw : DEFAULT_API_URL;
  return base.replace(/\/+$/, '');
}

function getApiToken(): string | undefined {
  const token = process.env.EXPO_PUBLIC_API_TOKEN?.trim();
  return token && token.length > 0 ? token : undefined;
}

type UnauthorizedHandler = (() => void) | null;
let unauthorizedHandler: UnauthorizedHandler = null;

export function setUnauthorizedHandler(handler: UnauthorizedHandler): void {
  unauthorizedHandler = handler;
}

export class ApiError extends Error {
  status: number;
  body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
  }
}

export async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const url = `${getBaseUrl()}${path.startsWith('/') ? path : `/${path}`}`;
  const headers = new Headers(init?.headers);

  if (init?.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const token = getApiToken();
  if (token && !headers.has('x-api-token')) {
    headers.set('x-api-token', token);
  }

  if (!headers.has('Authorization') && !path.startsWith('/api/auth/login')) {
    const bearer = await getStoredToken();
    if (bearer) {
      headers.set('Authorization', `Bearer ${bearer}`);
    }
  }

  const response = await fetch(url, {
    ...init,
    headers,
  });

  const text = await response.text();
  let body: unknown = null;
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = text;
    }
  }

  if (!response.ok) {
    if (response.status === 401 && !path.startsWith('/api/auth/login')) {
      await clearSession();
      unauthorizedHandler?.();
    }
    const message =
      body && typeof body === 'object' && 'error' in body && typeof (body as { error?: unknown }).error === 'string'
        ? (body as { error: string }).error
        : `HTTP ${response.status}`;
    throw new ApiError(message, response.status, body);
  }

  return body as T;
}

export function getApiBaseUrl(): string {
  return getBaseUrl();
}
