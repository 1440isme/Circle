import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  TextInput,
  Image,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { openAuthSessionAsync } from 'expo-web-browser';
import { parse } from 'expo-linking';
import { useRouter } from 'expo-router';
import { Mail, Lock, Eye, EyeOff, AlertCircle } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { createAuthSchemas, getFirstZodError } from '@circle/shared';
import { useThemeStore } from '../../src/stores/theme.store';
import { useLanguageStore } from '../../src/stores/language.store';
import { useAuthStore } from '../../src/stores/auth.store';
import { ApiError, mobileApiRequest } from '../../src/services/api';
import type { AuthResponseData, GoogleLoginResult, GoogleLoginStart } from '@circle/types';
import { Button } from '../../src/components/common/Button';
import { HeaderControls } from '../../src/components/common/HeaderControls';

export default function LoginScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useThemeStore();
  const { t, locale } = useLanguageStore();
  const setAuth = useAuthStore((s) => s.setAuth);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleProof, setGoogleProof] = useState<string | null>(null);
  const requiresNativeBuild = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
  const googleStatus = useQuery({
    queryKey: ['auth', 'google-status', 'mobile'],
    queryFn: async () => (await mobileApiRequest<{ enabled: boolean }>('/auth/google/status?platform=mobile', {
      skipAuth: true,
    })).data,
    enabled: !requiresNativeBuild && Platform.OS !== 'web',
    retry: false,
    staleTime: 60_000,
  });
  const googleUnavailable = requiresNativeBuild || (!googleStatus.isPending && googleStatus.data?.enabled !== true);

  const finishGoogle = async (proof: string, linkPassword?: string) => {
    const { data } = await mobileApiRequest<GoogleLoginResult>('/auth/google/finish', {
      method: 'POST',
      body: JSON.stringify({ proof, password: linkPassword }),
      skipAuth: true,
    });
    if ('requiresPassword' in data) {
      setPassword('');
      setGoogleProof(proof);
      return;
    }
    await setAuth(data.user, data.tokens);
    router.replace('/(tabs)');
  };

  const handleGoogle = async () => {
    if (loading || googleLoading) return;
    setApiError(null);
    setGoogleLoading(true);
    try {
      const { data } = await mobileApiRequest<GoogleLoginStart>('/auth/google/start', {
        method: 'POST',
        body: JSON.stringify({ platform: 'mobile' }),
        skipAuth: true,
      });
      const result = await openAuthSessionAsync(data.url, 'circle://login');
      if (result.type === 'success') {
        if (parse(result.url).queryParams?.google !== 'ready') {
          setApiError(t.auth.googleLoginFailed);
          return;
        }
        await finishGoogle(data.proof);
      }
    } catch (error) {
      setApiError(error instanceof ApiError ? error.message : t.auth.googleLoginFailed);
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleGoogleLink = async () => {
    if (!googleProof || !password || googleLoading) return;
    setApiError(null);
    setGoogleLoading(true);
    try {
      await finishGoogle(googleProof, password);
    } catch (error) {
      setApiError(error instanceof ApiError ? error.message : t.auth.googleLoginFailed);
    } finally {
      setPassword('');
      setGoogleLoading(false);
    }
  };

  const handleLogin = async () => {
    if (loading || googleLoading || googleProof) return;
    setApiError(null);

    const { loginSchema } = createAuthSchemas(locale);
    const validation = loginSchema.safeParse({ email: email.trim().toLowerCase(), password });
    if (!validation.success) {
      const errorMsg = getFirstZodError(validation.error);
      setApiError(errorMsg || t.auth.invalidInfo);
      return;
    }

    setLoading(true);
    try {
      const res = await mobileApiRequest<AuthResponseData>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(validation.data),
        skipAuth: true,
      });

      if (res.data?.tokens && res.data?.user) {
        await setAuth(res.data.user, res.data.tokens);
        router.replace('/(tabs)');
      }
    } catch (err: any) {
      if (
        err?.details?.code === 'ACCOUNT_NOT_ACTIVATED' ||
        err?.code === 'ACCOUNT_NOT_ACTIVATED' ||
        err?.message === t.auth.accountNotActivated ||
        err?.message?.toLowerCase().includes('not activated') ||
        err?.message?.toLowerCase().includes('kích hoạt')
      ) {
        router.push({
          pathname: '/(auth)/verify-otp',
          params: { email: validation.data.email, from: 'login' },
        });
        return;
      }
      setApiError(err?.message || t.auth.loginFailed);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.container, { backgroundColor: colors.canvas }]}
    >
      {/* Top Header */}
      <View style={[styles.topBar, { paddingTop: insets.top + 12 }]}>
        <View style={styles.brandRow}>
          <View style={[styles.brandBadge, { backgroundColor: colors.primary }]}>
            <Text style={[styles.brandBadgeText, { color: colors.onPrimary }]}>C</Text>
          </View>
          <Text style={[styles.brandTitle, { color: colors.text }]}>{t.common.appName}</Text>
        </View>
        <HeaderControls />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Welcome Prompt */}
        <View style={styles.promptSection}>
          <Text style={[styles.mainPrompt, { color: colors.text }]}>
            {t.auth.welcomeBack}
          </Text>
        </View>

        {/* API Error Banner */}
        {apiError ? (
          <View
            accessibilityRole="alert"
            style={[
              styles.errorBanner,
              { backgroundColor: `${colors.coral}15`, borderColor: `${colors.coral}30` },
            ]}
          >
            <AlertCircle size={16} color={colors.coral} />
            <Text style={[styles.errorBannerText, { color: colors.coral }]}>
              {apiError}
            </Text>
          </View>
        ) : null}

        {/* Form Fields - Seamless Native Inputs */}
        <View style={styles.formContainer}>
          {googleProof && (
            <Text style={[styles.linkPrompt, { color: colors.text }]}>{t.auth.googleLinkPassword}</Text>
          )}
          {!googleProof && <View
            style={[
              styles.nativeInputWrapper,
              {
                backgroundColor: colors.surface,
                borderColor: colors.hairline,
              },
            ]}
          >
            <Mail size={20} color={colors.subtle} />
            <View style={styles.inputInner}>
              {!email ? (
                <Text
                  pointerEvents="none"
                  style={[styles.placeholderOverlay, { color: colors.subtle }]}
                >
                  {t.auth.emailPlaceholder}
                </Text>
              ) : null}
              <TextInput
                style={[styles.nativeTextInput, { color: colors.text }]}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="next"
              />
            </View>
          </View>}

          {/* Password Input */}
          <View
            style={[
              styles.nativeInputWrapper,
              {
                marginTop: 12,
                backgroundColor: colors.surface,
                borderColor: colors.hairline,
              },
            ]}
          >
            <Lock size={20} color={colors.subtle} />
            <View style={styles.inputInner}>
              {!password ? (
                <Text
                  pointerEvents="none"
                  style={[styles.placeholderOverlay, { color: colors.subtle }]}
                >
                  {t.auth.passwordPlaceholder}
                </Text>
              ) : null}
              <TextInput
                style={[styles.nativeTextInput, { color: colors.text }]}
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                returnKeyType="done"
                accessibilityLabel={googleProof ? t.auth.googleLinkPassword : t.auth.passwordPlaceholder}
                editable={!googleLoading}
                onSubmitEditing={googleProof ? handleGoogleLink : handleLogin}
              />
            </View>
            <TouchableOpacity
              onPress={() => setShowPassword(!showPassword)}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              {showPassword ? (
                <EyeOff size={18} color={colors.subtle} />
              ) : (
                <Eye size={18} color={colors.subtle} />
              )}
            </TouchableOpacity>
          </View>

          {/* Forgot Password Row */}
          {!googleProof && <View style={styles.optionsRow}>
            <TouchableOpacity
              onPress={() => router.push('/(auth)/forgot-password')}
              activeOpacity={0.7}
            >
              <Text style={[styles.forgotText, { color: colors.sage }]}>
                {t.auth.forgotPassword}
              </Text>
            </TouchableOpacity>
          </View>}

          {/* Login Button */}
          <Button
            title={googleProof ? t.auth.googleLink : t.auth.login}
            onPress={googleProof ? handleGoogleLink : handleLogin}
            loading={loading || Boolean(googleProof && googleLoading)}
            disabled={googleLoading || Boolean(googleProof && !password)}
            style={{ marginTop: 8 }}
          />
          {googleProof ? (
            <Button title={t.common.cancel} variant="ghost" disabled={googleLoading} onPress={() => {
              setGoogleProof(null);
              setPassword('');
              setApiError(null);
            }} />
          ) : Platform.OS !== 'web' && (
            <>
              <View style={styles.loginDivider}>
                <View style={[styles.dividerLine, { backgroundColor: colors.hairline }]} />
                <Text style={[styles.dividerLabel, { color: colors.subtle }]}>{t.auth.loginDivider}</Text>
                <View style={[styles.dividerLine, { backgroundColor: colors.hairline }]} />
              </View>
              <Button
                title={t.auth.googleLogin}
                variant="outline"
                onPress={handleGoogle}
                disabled={loading || googleStatus.isPending || googleUnavailable}
                loading={googleLoading}
                icon={<Image source={require('../../assets/google-g.png')} style={styles.googleIcon} resizeMode="contain" accessible={false} />}
                style={{ marginTop: 8, borderColor: colors.hairline, backgroundColor: colors.surface }}
                textStyle={{ color: googleUnavailable ? colors.subtle : colors.text }}
              />
              {googleUnavailable && (
                <Text accessibilityLiveRegion="polite" style={[styles.googleStatus, { color: colors.subtle }]}>
                  {requiresNativeBuild ? t.auth.googleNativeBuildRequired : t.auth.googleUnavailable}
                </Text>
              )}
            </>
          )}
        </View>
      </ScrollView>

      {/* Bottom Footer - Link to Register */}
      <View
        style={[
          styles.bottomBar,
          {
            backgroundColor: colors.canvas,
            paddingBottom: Math.max(insets.bottom + 10, 20),
          },
        ]}
      >
        <TouchableOpacity
          onPress={() => router.push('/(auth)/register')}
          style={styles.registerLinkRow}
          activeOpacity={0.7}
        >
          <Text style={[styles.linkSubText, { color: colors.subtle }]}>
            {t.auth.noAccount}{' '}
          </Text>
          <Text style={[styles.linkHighlight, { color: colors.sage }]}>
            {t.auth.signUpNow}
          </Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'ios' ? 56 : 40,
    paddingBottom: 12,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandBadge: {
    width: 32,
    height: 32,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandBadgeText: {
    fontSize: 16,
    fontWeight: '800',
  },
  brandTitle: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  scrollContent: {
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 24,
  },
  promptSection: {
    marginBottom: 24,
  },
  mainPrompt: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.8,
    lineHeight: 34,
    marginBottom: 6,
  },
  subPrompt: {
    fontSize: 14,
    lineHeight: 20,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 16,
  },
  errorBannerText: {
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
  },
  linkPrompt: {
    fontSize: 15,
    fontWeight: '600',
  },
  loginDivider: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 12,
  },
  dividerLine: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
  },
  dividerLabel: {
    fontSize: 12,
  },
  googleStatus: {
    fontSize: 12,
    textAlign: 'center',
    marginTop: 4,
  },
  googleIcon: {
    width: 20,
    height: 20,
  },
  formContainer: {
    gap: 4,
  },
  nativeInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 56,
    borderRadius: 18,
    borderWidth: 1.5,
    paddingHorizontal: 16,
    gap: 12,
  },
  inputInner: {
    flex: 1,
    height: '100%',
    justifyContent: 'center',
    position: 'relative',
  },
  placeholderOverlay: {
    position: 'absolute',
    left: 0,
    fontSize: 16,
    fontWeight: '500',
    letterSpacing: 0,
  },
  nativeTextInput: {
    flex: 1,
    fontSize: 16,
    fontWeight: '500',
    letterSpacing: 0,
    padding: 0,
  },
  optionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginVertical: 12,
    paddingHorizontal: 2,
  },
  forgotText: {
    fontSize: 13,
    fontWeight: '600',
  },
  bottomBar: {
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: Platform.OS === 'ios' ? 34 : 20,
  },
  registerLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  linkSubText: {
    fontSize: 13,
  },
  linkHighlight: {
    fontSize: 13,
    fontWeight: '700',
  },
});
