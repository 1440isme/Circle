import { create } from 'zustand';
import { AuthTokens, AuthUserData } from '@circle/types';
import { UpdateProfileInput } from '@circle/shared';
import {
  hydrateAuthTokens,
  saveAuthTokens,
  clearAuthTokens,
  getUserData,
  saveUserData,
  getBootstrapSnapshot,
  saveBootstrapSnapshot,
} from '../services/storage';
import { mobileApiRequest } from '../services/api';
import { getDeviceId, revokePushTokenApi } from '../services/notifications.service';
import { useCircleStore } from './circle.store';
import { disconnectMobileSocket } from '../services/socket';
import { clearOfflineOutbox } from '../services/offline-outbox';

interface AuthState {
  user: AuthUserData | null;
  tokens: AuthTokens | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  pendingRedirect: string | null;

  initAuth: () => Promise<void>;
  setAuth: (user: AuthUserData, tokens: AuthTokens) => Promise<void>;
  setPendingRedirect: (path: string | null) => void;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  updateProfile: (dto: UpdateProfileInput) => Promise<AuthUserData>;
}

let initAuthPromise: Promise<void> | null = null;

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  tokens: null,
  isAuthenticated: false,
  isLoading: true,
  pendingRedirect: null,

  setPendingRedirect: (path: string | null) => set({ pendingRedirect: path }),

  initAuth: async () => {
    if (initAuthPromise) {
      return initAuthPromise;
    }

    initAuthPromise = (async () => {
      try {
        // J1 + J4: Parallelize SecureStore token hydration, user data, and bootstrap snapshot reads
        const [storedTokens, storedUser, snapshot] = await Promise.all([
          hydrateAuthTokens(),
          getUserData().catch(() => null),
          getBootstrapSnapshot().catch(() => null),
        ]);

        const effectiveUser = storedUser ?? snapshot?.user ?? null;

        if (storedTokens.accessToken && storedTokens.refreshToken && effectiveUser) {
          set({
            tokens: {
              accessToken: storedTokens.accessToken,
              refreshToken: storedTokens.refreshToken,
              expiresIn: 900,
            },
            user: effectiveUser,
            isAuthenticated: true,
            isLoading: false,
          });

          // Revalidate fresh profile in background without blocking cold start
          get().refreshProfile().catch(() => {});
        } else {
          set({ isAuthenticated: false, isLoading: false });
        }
      } catch {
        set({ isAuthenticated: false, isLoading: false });
      }
    })().finally(() => {
      initAuthPromise = null;
    });

    return initAuthPromise;
  },

  setAuth: async (user: AuthUserData, tokens: AuthTokens) => {
    await Promise.all([
      saveAuthTokens(tokens),
      saveUserData(user),
      saveBootstrapSnapshot({ user }).catch(() => {}),
    ]);
    useCircleStore.getState().resetEntryRedirect();
    set({
      user,
      tokens,
      isAuthenticated: true,
      isLoading: false,
    });
  },

  logout: async () => {
    try {
      // Revoke mobile device push token (NOT-09)
      try {
        const deviceId = await getDeviceId();
        await revokePushTokenApi(deviceId);
      } catch (err) {
        console.warn('Failed to revoke push token on logout:', err);
      }

      const { tokens } = get();
      if (tokens?.refreshToken) {
        await mobileApiRequest('/auth/logout', {
          method: 'POST',
          body: JSON.stringify({ refreshToken: tokens.refreshToken }),
          skipAuth: true,
        }).catch(() => {});
      }
    } finally {
      await clearAuthTokens();
      // The connection keeps the identity it was opened with, so the next account needs its own.
      disconnectMobileSocket();
      await clearOfflineOutbox().catch((error: unknown) => console.warn('Failed to clear pending changes:', error));
      useCircleStore.getState().setActiveCircle(null);
      useCircleStore.getState().resetEntryRedirect();
      set({
        user: null,
        tokens: null,
        isAuthenticated: false,
        isLoading: false,
        pendingRedirect: null,
      });
    }
  },

  refreshProfile: async () => {
    try {
      const res = await mobileApiRequest<AuthUserData>('/auth/me', {
        method: 'GET',
      });
      if (res.data) {
        await Promise.all([
          saveUserData(res.data),
          saveBootstrapSnapshot({ user: res.data }).catch(() => {}),
        ]);
        set({ user: res.data });
      }
    } catch (err: any) {
      if (err?.statusCode === 401) {
        await get().logout();
      }
    }
  },

  updateProfile: async (dto: UpdateProfileInput) => {
    const res = await mobileApiRequest<AuthUserData>('/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(dto),
    });
    if (res.data) {
      await Promise.all([
        saveUserData(res.data),
        saveBootstrapSnapshot({ user: res.data }).catch(() => {}),
      ]);
      set({ user: res.data });
    }
    return res.data;
  },
}));
