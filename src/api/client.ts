import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';

const REFRESH_TOKEN_KEY = 'fieldo_mobile_refresh_token';

const devHost = Constants.expoConfig?.hostUri?.split(':')[0];
const DEFAULT_BASE_URL = devHost
  ? `http://${devHost}:4000/api/v1`
  : Platform.OS === 'android'
    ? 'http://10.0.2.2:4000/api/v1'
    : 'http://localhost:4000/api/v1';

export const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL || DEFAULT_BASE_URL;

export interface ApiErrorPayload {
  code: string;
  message: string;
  details?: unknown;
  retryable?: boolean;
  requestId?: string;
}

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;
  public readonly requestId?: string;

  constructor(status: number, payload: ApiErrorPayload) {
    super(payload.message);
    this.status = status;
    this.code = payload.code;
    this.details = payload.details;
    this.requestId = payload.requestId;
  }
}

let accessTokenMemory: string | null = null;
let refreshPromise: Promise<string | null> | null = null;
let authGeneration = 0;

export function getAccessToken(): string | null {
  return accessTokenMemory;
}

export function setAccessToken(token: string | null) {
  accessTokenMemory = token;
}

export function bumpAuthGeneration(): number {
  authGeneration += 1;
  return authGeneration;
}

export function getAuthGeneration(): number {
  return authGeneration;
}

export async function getStoredRefreshToken(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export async function setStoredRefreshToken(token: string | null): Promise<void> {
  try {
    if (token) {
      await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, token);
    } else {
      await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
    }
  } catch {
    // SecureStore may be unavailable on web preview
  }
}

export async function refreshMobileSession(): Promise<string | null> {
  if (!refreshPromise) {
    const startGen = authGeneration;
    refreshPromise = (async () => {
      try {
        const refreshToken = await getStoredRefreshToken();
        if (!refreshToken) return null;

        const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Client-Type': 'MOBILE',
          },
          body: JSON.stringify({ refreshToken }),
        });

        if (!res.ok) {
          if (res.status === 401 || res.status === 403) {
            await setStoredRefreshToken(null);
            accessTokenMemory = null;
          }
          return null;
        }

        const json = await res.json();
        if (authGeneration !== startGen) return null;

        const newAccess = json?.data?.accessToken as string | undefined;
        const newRefresh = json?.data?.refreshToken as string | undefined;
        if (newRefresh) {
          await setStoredRefreshToken(newRefresh);
        }
        accessTokenMemory = newAccess ?? null;
        return accessTokenMemory;
      } catch {
        return null;
      } finally {
        refreshPromise = null;
      }
    })();
  }
  return refreshPromise;
}

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  idempotencyKey?: string;
  skipAuthRetry?: boolean;
}

export async function apiRequestWithMeta<
  T,
  M = { requestId?: string; nextCursor?: string | null; hasMore?: boolean },
>(path: string, options: ApiRequestOptions = {}): Promise<{ data: T; meta: M }> {
  const method = options.method ?? 'GET';
  const requestGen = authGeneration;
  const headers: Record<string, string> = {
    'X-Client-Type': 'MOBILE',
  };

  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.idempotencyKey) {
    headers['Idempotency-Key'] = options.idempotencyKey;
  }
  if (accessTokenMemory) {
    headers['Authorization'] = `Bearer ${accessTokenMemory}`;
  }

  const exec = async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12_000);
    try {
      return await fetch(`${API_BASE_URL}${path}`, {
        method,
        headers,
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
        signal: controller.signal,
      });
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        throw new ApiError(0, {
          code: 'NETWORK_TIMEOUT',
          message: `Request timed out reaching ${API_BASE_URL}. Ensure the API server is running and reachable from your phone.`,
        });
      }
      throw new ApiError(0, {
        code: 'NETWORK_ERROR',
        message: `Cannot connect to ${API_BASE_URL}. Ensure the API server is running on port 4000.`,
      });
    } finally {
      clearTimeout(timer);
    }
  };

  let res = await exec();

  if (res.status === 401 && !options.skipAuthRetry && !path.startsWith('/auth/') && authGeneration === requestGen) {
    const newToken = await refreshMobileSession();
    if (newToken && authGeneration === requestGen) {
      headers['Authorization'] = `Bearer ${newToken}`;
      res = await exec();
    }
  }

  const payload = await res.json().catch(() => null);
  if (!res.ok) {
    const errPayload: ApiErrorPayload = payload?.error ?? {
      code: 'HTTP_ERROR',
      message: `Request failed with status ${res.status}`,
    };
    throw new ApiError(res.status, errPayload);
  }

  return {
    data: payload.data as T,
    meta: (payload.meta ?? {}) as M,
  };
}

export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const res = await apiRequestWithMeta<T>(path, options);
  return res.data;
}
