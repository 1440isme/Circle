import React, { useState } from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Image,
} from 'react-native';
import { Text } from '../../src/components/ui/UserTypography';
import { useQuery } from '@tanstack/react-query';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { openAuthSessionAsync } from 'expo-web-browser';
import { parse } from 'expo-linking';
import { useRouter } from 'expo-router';
import { ArrowRight, Mail, Lock, AlertCircle } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { createAuthSchemas, getFirstZodError } from '@circle/shared';
import { useThemeStore } from '../../src/stores/theme.store';
import { useLanguageStore } from '../../src/stores/language.store';
import { useAuthStore } from '../../src/stores/auth.store';
import { ApiError, mobileApiRequest } from '../../src/services/api';
import type { AuthResponseData, GoogleLoginResult, GoogleLoginStart } from '@circle/types';
import { Button } from '../../src/components/common/Button';
import { HeaderControls } from '../../src/components/common/HeaderControls';
import { Input } from '../../src/components/common/Input';
import { AuthCard, authCardContentStyle } from '../../src/components/auth/AuthCard';
import { webUserRadius } from '../../src/components/ui/control-styles';

export default function LoginScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, resolvedTheme } = useThemeStore();
  const { t, locale } = useLanguageStore();
  const setAuth = useAuthStore((s) => s.setAuth);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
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
      <View style={[styles.topBar, { paddingTop: insets.top + 12 }]}>
        <View style={styles.brandRow}>
          <View style={[styles.brandBadge, { backgroundColor: colors.primary }]}>
            <Text style={[styles.brandBadgeText, { color: colors.charcoal }]}>C</Text>
          </View>
          <View style={styles.brandCopy}>
            <Text style={[styles.brandTitle, { color: colors.text }]}>{t.common.appName}</Text>
            <Text numberOfLines={2} style={[styles.brandTagline, { color: colors.subtle }]}>
              {t.auth.brandTagline}
            </Text>
          </View>
        </View>
        <HeaderControls />
      </View>

      <ScrollView
        contentContainerStyle={[authCardContentStyle, { paddingBottom: Math.max(16, insets.bottom) }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <AuthCard>
          <Text accessibilityRole="header" style={[styles.mainPrompt, { color: colors.text }]}>
            {t.auth.welcomeBack}
          </Text>

          {apiError && (
            <View
              accessibilityRole="alert"
              style={[styles.errorBanner, { backgroundColor: `${colors.coral}1A`, borderColor: `${colors.coral}4D` }]}
            >
              <AlertCircle size={16} color={colors.coral} />
              <Text style={[styles.errorBannerText, { color: colors.text }]}>{apiError}</Text>
            </View>
          )}

          {!googleProof && (
            <Input
              label={t.auth.email}
              accessibilityLabel={t.auth.email}
              placeholder={t.auth.emailPlaceholder}
              icon={<Mail size={16} color={colors.subtle} />}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoComplete="email"
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="next"
            />
          )}
          <Input
            isPassword
            label={googleProof ? t.auth.googleLinkPassword : t.auth.password}
            accessibilityLabel={t.auth.password}
            placeholder={t.auth.passwordPlaceholder}
            icon={<Lock size={16} color={colors.subtle} />}
            value={password}
            onChangeText={setPassword}
            autoComplete="current-password"
            autoCapitalize="none"
            returnKeyType="done"
            editable={!googleLoading}
            onSubmitEditing={googleProof ? handleGoogleLink : handleLogin}
            labelAction={!googleProof ? (
              <TouchableOpacity
                accessibilityRole="button"
                onPress={() => router.push('/(auth)/forgot-password')}
                style={styles.linkTarget}
                hitSlop={4}
              >
                <Text style={[styles.forgotText, { color: colors.sage }]}>{t.auth.forgotPassword}</Text>
              </TouchableOpacity>
            ) : undefined}
          />

          <Button
            title={googleProof ? t.auth.googleLink : t.auth.login}
            onPress={googleProof ? handleGoogleLink : handleLogin}
            loading={loading || Boolean(googleProof && googleLoading)}
            disabled={googleLoading || Boolean(googleProof && !password)}
            trailingIcon={<ArrowRight size={16} color={resolvedTheme === 'dark' ? colors.onPrimary : colors.primary} />}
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
                style={{ borderColor: colors.hairline, backgroundColor: resolvedTheme === 'dark' ? colors.surface : colors.canvas }}
                textStyle={{ color: googleUnavailable ? colors.subtle : colors.text }}
              />
              {googleUnavailable && (
                <Text accessibilityLiveRegion="polite" style={[styles.googleStatus, { color: colors.subtle }]}>
                  {requiresNativeBuild ? t.auth.googleNativeBuildRequired : t.auth.googleUnavailable}
                </Text>
              )}
            </>
          )}

          <TouchableOpacity
            onPress={() => router.push('/(auth)/register')}
            style={[styles.registerLinkRow, { borderColor: colors.hairline }]}
            accessibilityRole="link"
          >
            <Text style={[styles.linkSubText, { color: colors.subtle }]}>
              {t.auth.noAccount}{' '}
              <Text style={[styles.linkHighlight, { color: colors.sage }]}>{t.auth.signUpNow}</Text>
            </Text>
          </TouchableOpacity>
        </AuthCard>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingBottom: 12,
    gap: 8,
    minHeight: 80,
  },
  brandRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  brandCopy: { flex: 1 },
  brandBadge: {
    width: 40,
    height: 40,
    borderRadius: webUserRadius.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandBadgeText: { fontSize: 20, fontWeight: '700' },
  brandTitle: { fontSize: 20, fontWeight: '700', letterSpacing: -0.4 },
  brandTagline: { fontSize: 10, fontWeight: '600', letterSpacing: 0.7, textTransform: 'uppercase' },
  mainPrompt: {
    marginBottom: 32,
    fontSize: 24,
    fontWeight: '700',
    lineHeight: 32,
    letterSpacing: -0.5,
    textAlign: 'center',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    padding: 14,
    borderRadius: webUserRadius.surface,
    borderWidth: 1,
    marginBottom: 24,
  },
  errorBannerText: { fontSize: 12, flex: 1 },
  linkTarget: { minHeight: 22, justifyContent: 'center' },
  forgotText: { fontSize: 12, fontWeight: '500' },
  loginDivider: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 16, marginBottom: 12 },
  dividerLine: { flex: 1, height: StyleSheet.hairlineWidth },
  dividerLabel: { fontSize: 12 },
  googleStatus: { fontSize: 12, textAlign: 'center', marginTop: 6 },
  googleIcon: { width: 18, height: 18 },
  registerLinkRow: { borderTopWidth: 1, marginTop: 32, paddingTop: 24, alignItems: 'center' },
  linkSubText: { fontSize: 12, textAlign: 'center' },
  linkHighlight: { fontWeight: '600' },
});
