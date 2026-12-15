import * as SecureStore from 'expo-secure-store';
import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import { AuthTokens, AuthUserData } from '@circle/types';

const ACCESS_TOKEN_KEY = 'circle_access_token';
const REFRESH_TOKEN_KEY = 'circle_refresh_token';
const USER_DATA_KEY = 'circle_user_data';
const BOOTSTRAP_SNAPSHOT_KEY = 'circle_bootstrap_snapshot_v1';

export interface AuthTokenPair {
  accessToken: string | null;
  refreshToken: string | null;
}

export interface MobileBootstrapSnapshot {
  user: AuthUserData | null;
  circles: unknown[];
  updatedAt: number;
}

// In-memory fallback for non-native platforms (e.g. web preview)
const memoryStore = new Map<string, string>();

// J1 — In-Memory Token Manager: hydrated once on boot, updated synchronously on login/refresh/logout
let cachedTokens: AuthTokenPair = { accessToken: null, refreshToken: null };
let tokensHydrated = false;
let tokenHydrationPromise: Promise<AuthTokenPair> | null = null;

// J4 — In-memory mirror of bootstrap snapshot for synchronous cold-start initialData
let cachedBootstrapSnapshot: MobileBootstrapSnapshot | null = null;

export async function setItem(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, value);
    } else {
      memoryStore.set(key, value);
    }
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

export async function getItem(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    if (typeof localStorage !== 'undefined') {
      return localStorage.getItem(key);
    }
    return memoryStore.get(key) || null;
  }
  return await SecureStore.getItemAsync(key);
}

export async function deleteItem(key: string): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(key);
    } else {
      memoryStore.delete(key);
    }
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

function sanitizeCacheFileName(key: string): string {
  return `circle_cache_${key.replace(/[^a-zA-Z0-9_-]/g, '_')}.json`;
}

/**
 * Persistent JSON store backed by expo-file-system on native (avoids SecureStore's 2KB limit)
 * and localStorage / memoryStore on web.
 */
export async function setJsonCache<T>(key: string, value: T): Promise<void> {
  const serialized = JSON.stringify(value);
  if (Platform.OS === 'web') {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, serialized);
    } else {
      memoryStore.set(key, serialized);
    }
    return;
  }
  try {
    const file = new File(Paths.document, sanitizeCacheFileName(key));
    void file.write(serialized);
  } catch {
    memoryStore.set(key, serialized);
  }
}

export async function getJsonCache<T>(key: string): Promise<T | null> {
  let raw: string | null = null;
  if (Platform.OS === 'web') {
    if (typeof localStorage !== 'undefined') {
      raw = localStorage.getItem(key);
    } else {
      raw = memoryStore.get(key) ?? null;
    }
  } else {
    try {
      const file = new File(Paths.document, sanitizeCacheFileName(key));
      if (file.exists) {
        raw = await file.text();
      }
    } catch {
      raw = memoryStore.get(key) ?? null;
    }
  }
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function removeJsonCache(key: string): Promise<void> {
  memoryStore.delete(key);
  if (Platform.OS === 'web') {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(key);
    }
    return;
  }
  try {
    const file = new File(Paths.document, sanitizeCacheFileName(key));
    if (file.exists) {
      file.delete();
    }
  } catch (err) {
    console.warn('Failed to remove JSON cache file:', err);
  }
}

/**
 * Hydrate the in-memory token cache once on boot using parallel storage reads.
 */
export async function hydrateAuthTokens(): Promise<AuthTokenPair> {
  if (tokensHydrated) {
    return cachedTokens;
  }
  if (tokenHydrationPromise) {
    return tokenHydrationPromise;
  }
  tokenHydrationPromise = Promise.all([
    getItem(ACCESS_TOKEN_KEY).catch(() => null),
    getItem(REFRESH_TOKEN_KEY).catch(() => null),
  ])
    .then(([accessToken, refreshToken]) => {
      // Only overwrite if no synchronous save/clear occurred while awaiting storage
      if (!tokensHydrated) {
        cachedTokens = { accessToken, refreshToken };
        tokensHydrated = true;
      }
      return cachedTokens;
    })
    .finally(() => {
      tokenHydrationPromise = null;
    });

  return tokenHydrationPromise;
}

/**
 * Returns whether the in-memory token cache has been hydrated.
 */
export function isAuthTokensHydrated(): boolean {
  return tokensHydrated;
}

/**
 * Synchronous token read from in-memory cache (zero SecureStore IPC).
 */
export function getAuthTokensSync(): AuthTokenPair {
  return cachedTokens;
}

export async function saveAuthTokens(tokens: AuthTokens): Promise<void> {
  // Update in-memory cache synchronously before persisting so concurrent requests see the new token immediately
  cachedTokens = {
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
  };
  tokensHydrated = true;

  await Promise.all([
    setItem(ACCESS_TOKEN_KEY, tokens.accessToken),
    setItem(REFRESH_TOKEN_KEY, tokens.refreshToken),
  ]);
}

export async function getAuthTokens(): Promise<AuthTokenPair> {
  if (tokensHydrated) {
    return cachedTokens;
  }
  return hydrateAuthTokens();
}

export async function clearAuthTokens(): Promise<void> {
  // Clear in-memory cache synchronously first
  cachedTokens = { accessToken: null, refreshToken: null };
  tokensHydrated = true;
  cachedBootstrapSnapshot = null;

  await Promise.all([
    deleteItem(ACCESS_TOKEN_KEY).catch(() => {}),
    deleteItem(REFRESH_TOKEN_KEY).catch(() => {}),
    deleteItem(USER_DATA_KEY).catch(() => {}),
    removeJsonCache(BOOTSTRAP_SNAPSHOT_KEY).catch(() => {}),
  ]);
}

export async function saveUserData(user: AuthUserData): Promise<void> {
  if (cachedBootstrapSnapshot) {
    cachedBootstrapSnapshot = {
      ...cachedBootstrapSnapshot,
      user,
      updatedAt: Date.now(),
    };
  }
  await setItem(USER_DATA_KEY, JSON.stringify(user));
}

export async function getUserData(): Promise<AuthUserData | null> {
  const raw = await getItem(USER_DATA_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthUserData;
  } catch {
    return null;
  }
}

export async function saveBootstrapSnapshot(
  partial: Partial<Pick<MobileBootstrapSnapshot, 'user' | 'circles'>>,
): Promise<void> {
  const next: MobileBootstrapSnapshot = {
    user: partial.user !== undefined ? partial.user : (cachedBootstrapSnapshot?.user ?? null),
    circles: partial.circles !== undefined ? partial.circles : (cachedBootstrapSnapshot?.circles ?? []),
    updatedAt: Date.now(),
  };
  cachedBootstrapSnapshot = next;
  await setJsonCache(BOOTSTRAP_SNAPSHOT_KEY, next);
}

export async function getBootstrapSnapshot(): Promise<MobileBootstrapSnapshot | null> {
  if (cachedBootstrapSnapshot) {
    return cachedBootstrapSnapshot;
  }
  const stored = await getJsonCache<MobileBootstrapSnapshot>(BOOTSTRAP_SNAPSHOT_KEY);
  if (stored) {
    cachedBootstrapSnapshot = stored;
  }
  return stored;
}

export function getBootstrapSnapshotSync(): MobileBootstrapSnapshot | null {
  return cachedBootstrapSnapshot;
}

export async function clearBootstrapSnapshot(): Promise<void> {
  cachedBootstrapSnapshot = null;
  await removeJsonCache(BOOTSTRAP_SNAPSHOT_KEY);
}

export async function getStorageItem(key: string): Promise<string | null> {
  return await getItem(key);
}

export async function setStorageItem(key: string, value: string): Promise<void> {
  await setItem(key, value);
}
