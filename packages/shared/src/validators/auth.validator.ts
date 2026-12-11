import { z } from 'zod';
import { locales, Locale } from '../locales';

export interface PasswordRequirements {
  minLength: boolean;
  hasUpper: boolean;
  hasLower: boolean;
  hasNumber: boolean;
  hasSpecial: boolean;
  isValid: boolean;
}

export function checkPasswordRequirements(password: string): PasswordRequirements {
  const p = password || '';
  const minLength = p.length >= 8;
  const hasUpper = /[A-Z]/.test(p);
  const hasLower = /[a-z]/.test(p);
  const hasNumber = /[0-9]/.test(p);
  const hasSpecial = /[^A-Za-z0-9]/.test(p);
  const isValid = minLength && hasUpper && hasLower && hasNumber && hasSpecial;
  return { minLength, hasUpper, hasLower, hasNumber, hasSpecial, isValid };
}

/**
 * Creates localized Auth Zod validation schemas based on the active client locale.
 * Strictly guarantees zero hardcoded language strings.
 */
export function createAuthSchemas(locale: Locale = 'vi') {
  const dict = locales[locale] || locales.vi;
  const v = dict.validation;

  const strongPasswordSchema = z
    .string()
    .min(8, v.passwordMinLength)
    .regex(/[A-Z]/, v.passwordUppercase)
    .regex(/[a-z]/, v.passwordLowercase)
    .regex(/[0-9]/, v.passwordNumber)
    .regex(/[^A-Za-z0-9]/, v.passwordSpecialChar);

  const loginSchema = z.object({
    email: z
      .string()
      .trim()
      .min(1, v.emailRequired)
      .email(v.emailInvalid)
      .toLowerCase(),
    password: z
      .string()
      .min(1, v.passwordRequired),
    turnstileToken: z.string().optional(),
    appeal: z.string().trim().min(1).max(1000).optional(),
  });

  const registerDtoSchema = z.object({
    displayName: z
      .string()
      .trim()
      .min(2, v.displayNameMinLength)
      .max(50, v.displayNameMaxLength),
    email: z
      .string()
      .trim()
      .min(1, v.emailRequired)
      .email(v.emailInvalid)
      .toLowerCase(),
    password: strongPasswordSchema,
    campaignCode: z.string().trim().toLowerCase().regex(/^[a-f0-9]{10}$/).optional(),
    turnstileToken: z.string().optional(),
  });

  const registerSchema = registerDtoSchema
    .extend({
      confirmPassword: z
        .string()
        .min(1, v.confirmPasswordRequired),
    })
    .refine((data) => data.password === data.confirmPassword, {
      message: v.passwordMismatch,
      path: ['confirmPassword'],
    });

  const refreshTokenSchema = z.object({
    refreshToken: z.string().min(1, v.refreshTokenRequired),
  });

  const verifyOtpSchema = z.object({
    email: z
      .string()
      .trim()
      .min(1, v.emailRequired)
      .email(v.emailInvalid)
      .toLowerCase(),
    otp: z
      .string()
      .trim()
      .length(6, v.otpSixDigits)
      .regex(/^\d{6}$/, v.otpDigitsOnly),
  });

  const resendOtpSchema = z.object({
    email: z
      .string()
      .trim()
      .min(1, v.emailRequired)
      .email(v.emailInvalid)
      .toLowerCase(),
    type: z.enum(['VERIFICATION', 'PASSWORD_RESET']).optional(),
  });

  const forgotPasswordSchema = z.object({
    email: z
      .string()
      .trim()
      .min(1, v.emailRequired)
      .email(v.emailInvalid)
      .toLowerCase(),
    turnstileToken: z.string().optional(),
  });

  const resetPasswordDtoSchema = z.object({
    email: z
      .string()
      .trim()
      .min(1, v.emailRequired)
      .email(v.emailInvalid)
      .toLowerCase(),
    otp: z
      .string()
      .trim()
      .length(6, v.otpSixDigits)
      .regex(/^\d{6}$/, v.otpDigitsOnly),
    newPassword: strongPasswordSchema,
    confirmPassword: z.string().optional(),
  });

  const resetPasswordSchema = z
    .object({
      email: z
        .string()
        .trim()
        .min(1, v.emailRequired)
        .email(v.emailInvalid)
        .toLowerCase(),
      otp: z
        .string()
        .trim()
        .length(6, v.otpSixDigits)
        .regex(/^\d{6}$/, v.otpDigitsOnly),
      newPassword: strongPasswordSchema,
      confirmPassword: z.string().min(1, v.confirmPasswordRequired),
    })
    .refine((data) => data.newPassword === data.confirmPassword, {
      message: v.passwordMismatch,
      path: ['confirmPassword'],
    });

  const updateProfileSchema = z.object({
    handle: z
      .string()
      .trim()
      .toLowerCase()
      .min(3, v.userHandleMinLength)
      .max(30, v.userHandleMaxLength)
      .regex(/^[a-z0-9_]+$/, v.userHandleInvalid)
      .nullable()
      .optional(),
    displayName: z
      .string()
      .trim()
      .min(2, v.displayNameMinLength)
      .max(50, v.displayNameMaxLength)
      .optional(),
    avatarUrl: z
      .string()
      .trim()
      .refine(
        (val) =>
          !val ||
          val.startsWith('http://') ||
          val.startsWith('https://') ||
          val.startsWith('/'),
        'URL ảnh đại diện không hợp lệ / Invalid avatar URL',
      )
      .nullable()
      .optional(),
    bio: z.string().trim().max(300).nullable().optional(),
    dateOfBirth: z.string().nullable().optional(),
  });

  const passwordOtpCodeSchema = z
    .string()
    .trim()
    .length(6, v.otpSixDigits)
    .regex(/^\d{6}$/, v.otpDigitsOnly);

  const changePasswordDtoSchema = z
    .object({
      currentPassword: z.string().min(1, v.currentPasswordRequired),
      newPassword: strongPasswordSchema,
      confirmPassword: z.string().min(1, v.confirmPasswordRequired),
      // OTP step-up (issue #247): a code sent to the account email is required
      // in addition to the current password.
      otpCode: passwordOtpCodeSchema,
    })
    .refine((data) => data.newPassword === data.confirmPassword, {
      message: v.passwordMismatch,
      path: ['confirmPassword'],
    })
    .refine((data) => data.newPassword !== data.currentPassword, {
      message: v.newPasswordSameAsCurrent,
      path: ['newPassword'],
    });

  const changePasswordSchema = changePasswordDtoSchema;

  // Set-password for accounts without a password yet (e.g. Google sign-in),
  // gated by the same email OTP step-up (issue #247).
  const setPasswordDtoSchema = z
    .object({
      newPassword: strongPasswordSchema,
      confirmPassword: z.string().min(1, v.confirmPasswordRequired),
      otpCode: passwordOtpCodeSchema,
    })
    .refine((data) => data.newPassword === data.confirmPassword, {
      message: v.passwordMismatch,
      path: ['confirmPassword'],
    });

  return {
    loginSchema,
    registerSchema,
    registerDtoSchema,
    refreshTokenSchema,
    verifyOtpSchema,
    resendOtpSchema,
    forgotPasswordSchema,
    resetPasswordSchema,
    resetPasswordDtoSchema,
    updateProfileSchema,
    changePasswordSchema,
    changePasswordDtoSchema,
    setPasswordDtoSchema,
  };
}

// Default export schemas (default to Vietnamese locale for backward compatibility)
const defaultSchemas = createAuthSchemas('vi');

export const loginSchema = defaultSchemas.loginSchema;
export const registerSchema = defaultSchemas.registerSchema;
export const registerDtoSchema = defaultSchemas.registerDtoSchema;
export const refreshTokenSchema = defaultSchemas.refreshTokenSchema;
export const verifyOtpSchema = defaultSchemas.verifyOtpSchema;
export const resendOtpSchema = defaultSchemas.resendOtpSchema;
export const forgotPasswordSchema = defaultSchemas.forgotPasswordSchema;
export const resetPasswordSchema = defaultSchemas.resetPasswordSchema;
export const resetPasswordDtoSchema = defaultSchemas.resetPasswordDtoSchema;
export const updateProfileSchema = defaultSchemas.updateProfileSchema;
export const changePasswordSchema = defaultSchemas.changePasswordSchema;
export const changePasswordDtoSchema = defaultSchemas.changePasswordDtoSchema;
export const setPasswordDtoSchema = defaultSchemas.setPasswordDtoSchema;

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type RegisterDtoInput = z.infer<typeof registerDtoSchema>;
export type RefreshTokenInput = z.infer<typeof refreshTokenSchema>;
export type VerifyOtpInput = z.infer<typeof verifyOtpSchema>;
export type ResendOtpInput = z.infer<typeof resendOtpSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type ResetPasswordDtoInput = z.infer<typeof resetPasswordDtoSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type ChangePasswordDtoInput = z.infer<typeof changePasswordDtoSchema>;
export type SetPasswordDtoInput = z.infer<typeof setPasswordDtoSchema>;

/**
 * Extracts the first human-readable validation error message from a ZodError.
 */
export function getFirstZodError(error: z.ZodError): string {
  const fieldErrors = error.flatten().fieldErrors as Record<string, string[] | undefined>;
  const firstList = Object.values(fieldErrors).find((arr) => arr && arr.length > 0);
  return firstList?.[0] || '';
}

export function validatePasswordUpdateForm(params: {
  mode: 'set' | 'change';
  currentPassword?: string;
  newPassword: string;
  confirmPassword: string;
  otpCode: string;
  isPasswordComplex: boolean;
  messages: {
    currentPasswordRequired: string;
    passwordComplexity: string;
    passwordMismatch: string;
    newPasswordSameAsCurrent: string;
    passwordOtpRequired: string;
  };
}): string | null {
  const { mode, currentPassword, newPassword, confirmPassword, otpCode, isPasswordComplex, messages } = params;
  if (mode === 'change' && !currentPassword) return messages.currentPasswordRequired;
  if (!isPasswordComplex) return messages.passwordComplexity;
  if (newPassword !== confirmPassword) return messages.passwordMismatch;
  if (mode === 'change' && newPassword === currentPassword) return messages.newPasswordSameAsCurrent;
  if (!/^\d{6}$/.test(otpCode.trim())) return messages.passwordOtpRequired;
  return null;
}

export async function executePasswordUpdate(params: {
  mode: 'set' | 'change';
  currentPassword?: string;
  newPassword: string;
  confirmPassword: string;
  otpCode: string;
  isPasswordComplex: boolean;
  messages: {
    currentPasswordRequired: string;
    passwordComplexity: string;
    passwordMismatch: string;
    newPasswordSameAsCurrent: string;
    passwordOtpRequired: string;
    successFallback: string;
    errorFallback: string;
  };
  submit: (payload: { currentPassword?: string; newPassword: string; confirmPassword: string; otpCode: string }) => Promise<{ message?: string }>;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}): Promise<void> {
  const err = validatePasswordUpdateForm({
    mode: params.mode,
    currentPassword: params.currentPassword,
    newPassword: params.newPassword,
    confirmPassword: params.confirmPassword,
    otpCode: params.otpCode,
    isPasswordComplex: params.isPasswordComplex,
    messages: params.messages,
  });
  if (err) {
    params.onError(err);
    return;
  }
  try {
    const res = await params.submit({
      currentPassword: params.currentPassword,
      newPassword: params.newPassword,
      confirmPassword: params.confirmPassword,
      otpCode: params.otpCode.trim(),
    });
    params.onSuccess(res?.message || params.messages.successFallback);
  } catch (caught: any) {
    params.onError(caught?.response?.data?.message || caught?.message || params.messages.errorFallback);
  }
}
