import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { ApiResponse, AuthResponseData, SessionEntity, PublicUserEntity } from '@circle/types';
import {
  getAuthTokens,
  getAuthTokensSync,
  isAuthTokensHydrated,
  saveAuthTokens,
  clearAuthTokens,
} from './storage';
import { useLanguageStore } from '../stores/language.store';
import { getMobileAttestationHeaders, resetAppAttestState } from './attestation';
import { isAttestedAuthPath } from './attestation-headers';

export const DEFAULT_REQUEST_TIMEOUT_MS = 15_000;

export function getApiBaseUrl(): string {
  // 1. Explicit production / remote HTTPS environment variable
  if (process.env.EXPO_PUBLIC_API_URL?.startsWith('https://')) {
    const url = __stripEdgeChars(process.env.EXPO_PUBLIC_API_URL, '/');
    return url.endsWith('/api/v1') ? url : `${url}/api/v1`;
  }

  // 2. Web browser platform
  if (Platform.OS === 'web') {
    return 'http://localhost:4000/api/v1';
  }

  // 3. Dynamically extract Metro dev server IP when running via Expo Go on physical device
  // This automatically adapts to DHCP Wi-Fi IP changes so phone can always reach the backend
  const hostUri =
    Constants.expoConfig?.hostUri ||
    (Constants as any).expoGoConfig?.debuggerHost ||
    (Constants as any).manifest?.debuggerHost ||
    (Constants as any).manifest2?.extra?.expoClient?.hostUri ||
    (Constants as any).experienceUrl?.replace(/^exp:\/\//, '').split('/')[0] ||
    Constants.linkingUri?.replace(/^exp:\/\//, '').split('/')[0];

  if (hostUri) {
    const host = hostUri.split(':')[0];
    if (host && host !== 'localhost' && host !== '127.0.0.1') {
      return `http://${host}:4000/api/v1`;
    }
  }

  // 4. Explicit local environment variable
  if (process.env.EXPO_PUBLIC_API_URL) {
    const url = __stripEdgeChars(process.env.EXPO_PUBLIC_API_URL, '/');
    return url.endsWith('/api/v1') ? url : `${url}/api/v1`;
  }

  // 5. Android Emulator loopback (only when running on emulator and no LAN host extracted)
  if (Platform.OS === 'android') {
    return 'http://10.0.2.2:4000/api/v1'; // NOSONAR — Android emulator loopback (dev-only)
  }

  // 6. Default fallback to localhost for simulator or LAN IP (dev only)
  if (typeof __DEV__ !== 'undefined' && !__DEV__) {
    console.error(
      '[CIRCLE] EXPO_PUBLIC_API_URL is not configured with HTTPS for a production build.',
    );
  }
  return 'http://localhost:4000/api/v1';
}

export const API_BASE_URL = getApiBaseUrl();

export function resolveMobileMediaUrl(url?: string | null): string {
  if (!url) return '';
  if (url.startsWith('data:') || url.startsWith('file://')) return url;
  const mobileBase = getApiBaseUrl().replace(/\/api\/v1\/?$/, '');
  if (url.startsWith('/')) {
    return `${mobileBase}${url}`;
  }
  if (
    (typeof __DEV__ === 'undefined' || __DEV__) &&
    (url.includes('localhost:4000') || url.includes('127.0.0.1:4000'))
  ) {
    return url.replace(/http:\/\/(localhost|127\.0\.0\.1):4000/, mobileBase);
  }
  return url;
}

export type ImageKitTransformPreset = 'avatar' | 'thumb' | 'grid';

const IMAGEKIT_TRANSFORM_MAP: Record<ImageKitTransformPreset, string> = {
  avatar: 'w-200,q-75',
  thumb: 'w-200,q-75',
  grid: 'w-500,q-80',
};

/**
 * Appends ImageKit on-the-fly thumbnail transform parameters (`tr=w-200,q-75` or `tr=w-500,q-80`)
 * for ImageKit CDN URLs, leaving non-ImageKit/local/data URIs untouched.
 */
export function buildImageKitThumbnailUrl(
  url: string | null | undefined,
  preset: ImageKitTransformPreset = 'thumb',
): string {
  if (!url) return '';
  const resolved = resolveMobileMediaUrl(url);
  if (
    !resolved ||
    resolved.startsWith('data:') ||
    resolved.startsWith('file://') ||
    !resolved.includes('ik.imagekit.io')
  ) {
    return resolved;
  }
  // Never mutate already-signed (`ik-s=`) or already-transformed (`tr=` / `/tr:`) ImageKit URLs:
  // appending query params invalidates ImageKit's HMAC signature and breaks thumbnails with 403.
  if (/[?&](?:ik-s|tr)=/.test(resolved) || /\/tr:/.test(resolved)) {
    return resolved;
  }
  const transform = IMAGEKIT_TRANSFORM_MAP[preset];
  const hashIdx = resolved.indexOf('#');
  const base = hashIdx >= 0 ? resolved.slice(0, hashIdx) : resolved;
  const hash = hashIdx >= 0 ? resolved.slice(hashIdx) : '';
  const separator = base.includes('?') ? '&' : '?';
  return `${base}${separator}tr=${transform}${hash}`;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public statusCode: number,
    public details?: any,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export interface RequestOptions extends RequestInit {
  skipAuth?: boolean;
  retryCount?: number;
  timeoutMs?: number;
  onResponse?: (response: Response) => void;
}

let isRefreshing = false;
let refreshSubscribers: ((token: string | null) => void)[] = [];

function onTokenRefreshed(token: string | null) {
  refreshSubscribers.forEach((cb) => cb(token));
  refreshSubscribers = [];
}

function addRefreshSubscriber(cb: (token: string | null) => void) {
  refreshSubscribers.push(cb);
}

async function resolveCurrentTokens() {
  return isAuthTokensHydrated() ? getAuthTokensSync() : await getAuthTokens();
}

function createTimedFetchSignal(
  timeoutMs: number,
  externalSignal?: AbortSignal | null,
): { signal: AbortSignal; cleanup: () => void; didTimeout: () => boolean } {
  const controller = new AbortController();
  let timedOut = false;

  const onExternalAbort = () => {
    controller.abort(externalSignal?.reason);
  };

  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort(externalSignal.reason);
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  const timer =
    timeoutMs > 0
      ? setTimeout(() => {
          timedOut = true;
          controller.abort();
        }, timeoutMs)
      : null;

  return {
    signal: controller.signal,
    didTimeout: () => timedOut,
    cleanup: () => {
      if (timer) clearTimeout(timer);
      if (externalSignal) {
        externalSignal.removeEventListener('abort', onExternalAbort);
      }
    },
  };
}

async function silentRefreshToken(): Promise<string> {
  const { refreshToken } = await resolveCurrentTokens();
  if (!refreshToken) {
    throw new ApiError('No refresh token available', 401);
  }

  const baseUrl = getApiBaseUrl();
  const { signal, cleanup } = createTimedFetchSignal(DEFAULT_REQUEST_TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(`${baseUrl}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
      signal,
    });
  } finally {
    cleanup();
  }

  const t = useLanguageStore.getState().t;

  const data: ApiResponse<AuthResponseData> = await response.json();
  if (!response.ok || !data.data?.tokens) {
    await clearAuthTokens();
    throw new ApiError(data.message || t.common.sessionExpired, response.status);
  }

  await saveAuthTokens(data.data.tokens);
  return data.data.tokens.accessToken;
}

export async function mobileApiRequest<T>(
  endpoint: string,
  options: RequestOptions = {},
): Promise<ApiResponse<T>> {
  const {
    skipAuth = false,
    retryCount = 0,
    timeoutMs = DEFAULT_REQUEST_TIMEOUT_MS,
    headers = {},
    onResponse,
    signal: externalSignal,
    ...customConfig
  } = options;
  const t = useLanguageStore.getState().t;

  const currentLocale = useLanguageStore.getState().locale;
  const defaultHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    'x-circle-locale': currentLocale,
    'Accept-Language': currentLocale,
    // Issue #251: identifies the native client. On its own this header
    // proves nothing and exempts nothing — the public auth endpoints
    // additionally require the verified attestation headers attached
    // below (PR #260 review).
    'x-client-platform': 'mobile',
  };

  // App attestation (issue #251): public auth requests carry a platform
  // proof bound to a single-use backend challenge, which is what the
  // backend verifies instead of trusting the platform header.
  let attestationKind: string | undefined;
  const requestMethod = String((options as RequestInit).method ?? 'GET').toUpperCase();
  if (requestMethod === 'POST' && isAttestedAuthPath(endpoint)) {
    const attestationHeaders = await getMobileAttestationHeaders();
    Object.assign(defaultHeaders, attestationHeaders);
    attestationKind = attestationHeaders['x-attestation-kind'];
  }

  if (!skipAuth) {
    const { accessToken } = await resolveCurrentTokens();
    if (accessToken) {
      defaultHeaders['Authorization'] = `Bearer ${accessToken}`;
    }
  }

  const baseUrl = getApiBaseUrl();
  const url =
    endpoint.startsWith('http://') || endpoint.startsWith('https://')
      ? resolveMobileMediaUrl(endpoint)
      : `${baseUrl}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;

  const { signal, cleanup, didTimeout } = createTimedFetchSignal(timeoutMs, externalSignal);
  let response: Response;
  try {
    response = await fetch(url, {
      ...customConfig,
      signal,
      headers: {
        ...defaultHeaders,
        ...(headers as Record<string, string>),
      },
    });
  } catch (err: any) {
    if (didTimeout()) {
      throw new ApiError(t.common.networkError, 408, err);
    }
    throw new ApiError(t.common.networkError, 0, err);
  } finally {
    cleanup();
  }

  // If an assertion-backed auth request was rejected, the backend may
  // no longer know this device key: re-register it on the next attempt.
  if (!response.ok && attestationKind === 'assertion') {
    void resetAppAttestState();
  }

  // Handle 401 Silent Refresh
  if (response.status === 401 && !skipAuth && retryCount === 0) {
    if (!isRefreshing) {
      isRefreshing = true;
      try {
        const newAccessToken = await silentRefreshToken();
        isRefreshing = false;
        onTokenRefreshed(newAccessToken);

        return mobileApiRequest<T>(endpoint, {
          ...options,
          retryCount: retryCount + 1,
        });
      } catch (refreshErr) {
        isRefreshing = false;
        onTokenRefreshed(null);
        throw refreshErr;
      }
    }

    return new Promise((resolve, reject) => {
      addRefreshSubscriber((newToken) => {
        if (!newToken) {
          return reject(new ApiError(t.common.sessionExpired, 401));
        }
        resolve(
          mobileApiRequest<T>(endpoint, {
            ...options,
            retryCount: retryCount + 1,
          }),
        );
      });
    });
  }

  const rawText = await response.text();
  let resData: ApiResponse<T>;
  if (!rawText || !rawText.trim()) {
    resData = {
      success: response.ok,
      statusCode: response.status,
      data: null as T,
      timestamp: new Date().toISOString(),
    };
  } else {
    try {
      resData = JSON.parse(rawText) as ApiResponse<T>;
    } catch {
      if (!response.ok) {
        throw new ApiError(t.common.unknownError, response.status);
      }
      resData = {
        success: true,
        statusCode: response.status,
        data: null as T,
        timestamp: new Date().toISOString(),
      };
    }
  }
  onResponse?.(response);

  if (!response.ok) {
    const rawDetails = (resData as any)?.details;
    const message =
      resData?.message ||
      (Array.isArray(rawDetails) ? rawDetails[0] : t.common.unknownError);
    throw new ApiError(message, response.status, resData);
  }

  return resData;
}

/**
 * Fetch all active sessions for current user on mobile
 */
export async function getUserSessionsApi(): Promise<SessionEntity[]> {
  const { refreshToken } = await resolveCurrentTokens();
  const headers: Record<string, string> = {};
  if (refreshToken) {
    headers['x-refresh-token'] = refreshToken;
  }

  const res = await mobileApiRequest<SessionEntity[]>('/auth/sessions', {
    method: 'GET',
    headers,
  });

  return res.data;
}

/**
 * Revoke a specific session on mobile
 */
export async function revokeSessionApi(sessionId: string): Promise<{ message: string }> {
  const res = await mobileApiRequest<{ message: string }>(`/auth/sessions/${sessionId}`, {
    method: 'DELETE',
  });

  return res.data;
}

/**
 * Revoke all other sessions on mobile
 */
export async function revokeOtherSessionsApi(): Promise<{ count: number; message: string }> {
  const { refreshToken } = await resolveCurrentTokens();
  const headers: Record<string, string> = {};
  if (refreshToken) {
    headers['x-refresh-token'] = refreshToken;
  }

  const res = await mobileApiRequest<{ count: number; message: string }>('/auth/sessions/other', {
    method: 'DELETE',
    headers,
  });

  return res.data;
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
  otpCode: string;
}

export interface SetPasswordPayload {
  newPassword: string;
  confirmPassword: string;
  otpCode: string;
}

/**
 * Issue #247: request the email OTP step-up for set/change password.
 */
export async function requestPasswordOtpApi(): Promise<{ message: string }> {
  const res = await mobileApiRequest<{ message: string }>('/auth/password/otp', {
    method: 'POST',
  });
  return res.data;
}

/**
 * Issue #247: set a first password for accounts without one (Google sign-in).
 */
export async function setPasswordApi(
  payload: SetPasswordPayload,
): Promise<{ message: string }> {
  const { refreshToken } = await resolveCurrentTokens();
  const headers: Record<string, string> = {};
  if (refreshToken) {
    headers['x-refresh-token'] = refreshToken;
  }

  const res = await mobileApiRequest<{ message: string }>('/auth/set-password', {
    method: 'POST',
    body: JSON.stringify(payload),
    headers,
  });

  return res.data;
}

/**
 * ACC-10: Change password in mobile settings.
 */
export async function changePasswordApi(
  payload: ChangePasswordPayload,
): Promise<{ message: string }> {
  const { refreshToken } = await resolveCurrentTokens();
  const headers: Record<string, string> = {};
  if (refreshToken) {
    headers['x-refresh-token'] = refreshToken;
  }

  const res = await mobileApiRequest<{ message: string }>('/auth/change-password', {
    method: 'POST',
    body: JSON.stringify(payload),
    headers,
  });

  return res.data;
}

/**
 * Searches users by handle/displayName (privacy-preserving, no email).
 */
export async function searchPublicUsersApi(query?: string): Promise<PublicUserEntity[]> {
  const params = query ? `?q=${encodeURIComponent(query)}` : '';
  const res = await mobileApiRequest<PublicUserEntity[]>(`/auth/users/search${params}`, {
    method: 'GET',
  });
  return res.data;
}

function __stripEdgeChars(value: string, chars: string, leading = false): string {
  let s = 0, e = value.length;
  if (leading) while (s < e && chars.includes(value.charAt(s))) s++;
  while (e > s && chars.includes(value.charAt(e - 1))) e--;
  return value.slice(s, e);
}
