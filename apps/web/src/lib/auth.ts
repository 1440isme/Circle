import { AuthResponseData, AuthUserData, PublicUserEntity, SessionEntity } from '@circle/types';
import {
  ForgotPasswordInput,
  RegisterInput,
  ResendOtpInput,
  ResetPasswordInput,
  UpdateProfileInput,
  VerifyOtpInput,
} from '@circle/shared';
import { ApiError, apiRequest } from './api';
import { clearAuthStorage, getStoredTokens, saveTokens, saveUser } from './auth-storage';

export interface RegisterPayload {
  campaignCode?: string;
  email: string;
  password: string;
  displayName: string;
  turnstileToken?: string;
}

export interface LoginPayload {
  appeal?: string;
  email: string;
  password: string;
  turnstileToken?: string;
}

/**
 * Register a new user account (unactivated, sends OTP).
 */
export async function registerApi(payload: RegisterPayload): Promise<AuthResponseData> {
  const res = await apiRequest<AuthResponseData>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
    skipAuth: true,
  });

  if (res.data?.tokens) {
    saveTokens(res.data.tokens);
  }
  if (res.data?.user) {
    saveUser(res.data.user);
  }

  return res.data;
}

/**
 * Verify 6-digit OTP to activate account.
 */
export async function verifyOtpApi(payload: VerifyOtpInput): Promise<AuthResponseData> {
  const res = await apiRequest<AuthResponseData>('/auth/verify-otp', {
    method: 'POST',
    body: JSON.stringify(payload),
    skipAuth: true,
  });

  if (res.data?.tokens) {
    saveTokens(res.data.tokens);
  }
  if (res.data?.user) {
    saveUser(res.data.user);
  }

  return res.data;
}

/**
 * Resend OTP code with cooldown check.
 */
export async function resendOtpApi(payload: ResendOtpInput): Promise<{ message: string }> {
  const res = await apiRequest<{ message: string }>('/auth/resend-otp', {
    method: 'POST',
    body: JSON.stringify(payload),
    skipAuth: true,
  });

  return res.data;
}

/**
 * Request password recovery OTP.
 */
export async function forgotPasswordApi(
  payload: ForgotPasswordInput,
): Promise<{ message: string }> {
  const res = await apiRequest<{ message: string }>('/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify(payload),
    skipAuth: true,
  });

  return res.data;
}

export interface ResetPasswordPayload {
  email: string;
  otp: string;
  newPassword: string;
}

/**
 * Reset password with verified OTP.
 */
export async function resetPasswordApi(
  payload: ResetPasswordPayload | ResetPasswordInput,
): Promise<{ message: string }> {
  const { email, otp, newPassword } = payload;
  const res = await apiRequest<{ message: string }>('/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify({ email, otp, newPassword }),
    skipAuth: true,
  });

  return res.data;
}

/**
 * Login with email and password.
 */
export type WebLoginResult = AuthResponseData | { admin: true };

export async function loginApi(payload: LoginPayload): Promise<WebLoginResult> {
  const response = await fetch('/api/auth/login', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-circle-locale': localStorage.getItem('circle_locale') ?? 'vi',
    },
    body: JSON.stringify(payload),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(result.message || '', response.status, result);
  if ('admin' in result.data) {
    clearAuthStorage();
    return { admin: true };
  }
  saveTokens(result.data.tokens);
  saveUser(result.data.user);
  return result.data;
}

/**
 * Fetch current user profile from /auth/me.
 */
export async function getCurrentUserApi(): Promise<AuthUserData> {
  const res = await apiRequest<AuthUserData>('/auth/me', {
    method: 'GET',
  });

  saveUser(res.data);
  return res.data;
}

/**
 * Update user profile (displayName, avatarUrl, bio, coverUrl, dateOfBirth).
 */
export async function updateProfileApi(
  payload: UpdateProfileInput,
): Promise<AuthUserData> {
  const res = await apiRequest<AuthUserData>('/auth/profile', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });

  saveUser(res.data);
  return res.data;
}

/**
 * Logout current session.
 */
export async function logoutApi(): Promise<void> {
  const { refreshToken } = getStoredTokens();
  try {
    await apiRequest<{ message: string }>('/auth/logout', {
      method: 'POST',
      body: JSON.stringify({ refreshToken: refreshToken || undefined }),
    });
  } catch {
    // Silently continue clearing local state even if backend is unreachable
  } finally {
    clearAuthStorage();
  }
}

/**
 * Fetch all active sessions for the current authenticated user.
 */
export async function getUserSessionsApi(): Promise<SessionEntity[]> {
  const { refreshToken } = getStoredTokens();
  const headers: Record<string, string> = {};
  if (refreshToken) {
    headers['x-refresh-token'] = refreshToken;
  }

  const res = await apiRequest<SessionEntity[]>('/auth/sessions', {
    method: 'GET',
    headers,
  });

  return res.data;
}

/**
 * Revoke a specific session by its sessionId.
 */
export async function revokeSessionApi(sessionId: string): Promise<{ message: string }> {
  const res = await apiRequest<{ message: string }>(`/auth/sessions/${sessionId}`, {
    method: 'DELETE',
  });

  return res.data;
}

/**
 * Revoke all other sessions except the current active session.
 */
export async function revokeOtherSessionsApi(): Promise<{ count: number; message: string }> {
  const { refreshToken } = getStoredTokens();
  const headers: Record<string, string> = {};
  if (refreshToken) {
    headers['x-refresh-token'] = refreshToken;
  }

  const res = await apiRequest<{ count: number; message: string }>('/auth/sessions/other', {
    method: 'DELETE',
    headers,
  });

  return res.data;
}

/**
 * Searches users by handle/displayName (privacy-preserving, no email).
 */
export async function searchPublicUsersApi(query?: string): Promise<PublicUserEntity[]> {
  const params = query ? `?q=${encodeURIComponent(query)}` : '';
  const res = await apiRequest<PublicUserEntity[]>(`/auth/users/search${params}`, {
    method: 'GET',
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
  const res = await apiRequest<{ message: string }>('/auth/password/otp', {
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
  const { refreshToken } = getStoredTokens();
  const headers: Record<string, string> = {};
  if (refreshToken) {
    headers['x-refresh-token'] = refreshToken;
  }

  const res = await apiRequest<{ message: string }>('/auth/set-password', {
    method: 'POST',
    body: JSON.stringify(payload),
    headers,
  });
  return res.data;
}

/**
 * ACC-10: Change user password in settings.
 */
export async function changePasswordApi(
  payload: ChangePasswordPayload,
): Promise<{ message: string }> {
  const { refreshToken } = getStoredTokens();
  const headers: Record<string, string> = {};
  if (refreshToken) {
    headers['x-refresh-token'] = refreshToken;
  }

  const res = await apiRequest<{ message: string }>('/auth/change-password', {
    method: 'POST',
    body: JSON.stringify(payload),
    headers,
  });

  return res.data;
}




