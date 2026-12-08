import React, { useState, useRef } from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Text, TextInput } from '../../src/components/ui/UserTypography';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  ArrowRight,
  User,
  Mail,
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  Check,
  AlertCircle,
  Sparkles,
} from 'lucide-react-native';
import { createAuthSchemas, getFirstZodError, checkPasswordRequirements } from '@circle/shared';
import { useThemeStore } from '../../src/stores/theme.store';
import { useLanguageStore } from '../../src/stores/language.store';
import { mobileApiRequest } from '../../src/services/api';
import { AuthResponseData } from '@circle/types';
import { Button } from '../../src/components/common/Button';
import { AuthCard, authCardContentStyle } from '../../src/components/auth/AuthCard';
import { HeaderControls } from '../../src/components/common/HeaderControls';
import { PasswordComplexityChecklist } from '../../src/components/auth/PasswordComplexityChecklist';

export default function RegisterScreen() {
  const router = useRouter();
  const { campaign } = useLocalSearchParams<{ campaign?: string }>();
  const insets = useSafeAreaInsets();
  const { colors } = useThemeStore();
  const { t, locale } = useLanguageStore();

  // 3-Step Wizard: 1 = Name, 2 = Email, 3 = Password
  const [step, setStep] = useState<1 | 2 | 3>(1);

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  // Issue #251: explicit consent, unchecked by default — same rule as web.
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  // Validation helpers
  const isNameValid = displayName.trim().length >= 2;
  const isEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const passwordReqs = checkPasswordRequirements(password);
  const isPasswordMatching = password.length > 0 && password === confirmPassword;
  const isStep3Valid = passwordReqs.isValid && isPasswordMatching && agreeTerms;

  const handleNextStep = () => {
    setApiError(null);
    if (step === 1 && isNameValid) {
      setStep(2);
    } else if (step === 2 && isEmailValid) {
      setStep(3);
    }
  };

  const handlePrevStep = () => {
    setApiError(null);
    if (step === 3) setStep(2);
    else if (step === 2) setStep(1);
    else router.push('/(auth)/login');
  };

  const handleFinalSubmit = async () => {
    setApiError(null);

    const { registerSchema } = createAuthSchemas(locale);
    const validation = registerSchema.safeParse({
      displayName: displayName.trim(),
      email: email.trim().toLowerCase(),
      password,
      confirmPassword,
    });

    if (!validation.success) {
      const errorMsg = getFirstZodError(validation.error);
      setApiError(errorMsg || t.auth.invalidInfo);
      return;
    }

    setLoading(true);
    try {
      await mobileApiRequest<AuthResponseData>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          displayName: validation.data.displayName,
          email: validation.data.email,
          password: validation.data.password,
          ...(typeof campaign === 'string' && /^[a-f0-9]{10}$/.test(campaign) && { campaignCode: campaign }),
        }),
        skipAuth: true,
      });

      router.push({
        pathname: '/(auth)/verify-otp',
        params: { email: validation.data.email, from: 'register' },
      });
    } catch (err: any) {
      setApiError(err?.message || t.auth.registerFailed);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.container, { backgroundColor: colors.canvas }]}
    >
      {/* Top Header & Step Progress Bar */}
      <View style={[styles.topBar, { paddingTop: insets.top + 12 }]}>
        <TouchableOpacity
          onPress={handlePrevStep}
          activeOpacity={0.7}
          hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
          style={[
            styles.backBtn,
            { backgroundColor: colors.wash },
          ]}
          accessibilityLabel={t.common.back}
        >
          <ArrowLeft size={18} color={colors.text} />
        </TouchableOpacity>

        {/* 3-Segment Progress Bar */}
        <View style={styles.progressBar}>
          <View
            style={[
              styles.progressSegment,
              { backgroundColor: colors.primary },
            ]}
          />
          <View
            style={[
              styles.progressSegment,
              {
                backgroundColor:
                  step >= 2
                    ? colors.primary
                    : colors.hairline,
              },
            ]}
          />
          <View
            style={[
              styles.progressSegment,
              {
                backgroundColor:
                  step >= 3
                    ? colors.primary
                    : colors.hairline,
              },
            ]}
          />
        </View>

        <HeaderControls />
      </View>

      <ScrollView
        contentContainerStyle={authCardContentStyle}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <AuthCard>
          {/* Step Counter Badge */}
          <View
            style={[
              styles.stepBadge,
              { backgroundColor: colors.wash },
            ]}
          >
            <Sparkles size={12} color={colors.sage} />
            <Text style={[styles.stepBadgeText, { color: colors.sage }]}>
              {step === 1
                ? t.auth.wizardStep1Badge
                : step === 2
                ? t.auth.wizardStep2Badge
                : t.auth.wizardStep3Badge}
            </Text>
          </View>

          {/* API Error Notification */}
          {apiError ? (
            <View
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

          {/* ---------------- STEP 1: DISPLAY NAME ---------------- */}
          {step === 1 && (
            <View style={styles.stepContent}>
              <Text style={[styles.mainPrompt, { color: colors.text }]}>
                {t.auth.wizardStep1Prompt}
              </Text>
              <Text style={[styles.subPrompt, { color: colors.subtle }]}>
                {t.auth.wizardStep1SubPrompt}
              </Text>

              <View
                style={[
                  styles.nativeInputWrapper,
                  {
                    backgroundColor: colors.surface,
                    borderColor: isNameValid ? colors.primary : colors.hairline,
                  },
                ]}
              >
                <User size={20} color={isNameValid ? colors.primary : colors.subtle} />
                <View style={styles.inputInner}>
                  {!displayName ? (
                    <Text
                      pointerEvents="none"
                      style={[styles.placeholderOverlay, { color: colors.subtle }]}
                    >
                      {t.auth.displayNamePlaceholder}
                    </Text>
                  ) : null}
                  <TextInput
                    style={[styles.nativeTextInput, { color: colors.text }]}
                    value={displayName}
                    onChangeText={setDisplayName}
                    autoFocus
                    returnKeyType="next"
                    onSubmitEditing={isNameValid ? handleNextStep : undefined}
                  />
                </View>
                {isNameValid ? (
                  <CheckCircle2 size={18} color={colors.primary} />
                ) : null}
              </View>
            </View>
          )}

          {/* ---------------- STEP 2: EMAIL ---------------- */}
          {step === 2 && (
            <View style={styles.stepContent}>
              <Text style={[styles.mainPrompt, { color: colors.text }]}>
                {t.auth.wizardStep2Prompt}
              </Text>
              <Text style={[styles.subPrompt, { color: colors.subtle }]}>
                {t.auth.wizardStep2SubPrompt}
              </Text>

              <View
                style={[
                  styles.nativeInputWrapper,
                  {
                    backgroundColor: colors.surface,
                    borderColor: isEmailValid ? colors.primary : colors.hairline,
                  },
                ]}
              >
                <Mail size={20} color={isEmailValid ? colors.primary : colors.subtle} />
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
                    autoFocus
                    returnKeyType="next"
                    onSubmitEditing={isEmailValid ? handleNextStep : undefined}
                  />
                </View>
                {isEmailValid ? (
                  <CheckCircle2 size={18} color={colors.primary} />
                ) : null}
              </View>
            </View>
          )}

          {/* ---------------- STEP 3: PASSWORD ---------------- */}
          {step === 3 && (
            <View style={styles.stepContent}>
              <Text style={[styles.mainPrompt, { color: colors.text }]}>
                {t.auth.wizardStep3Prompt}
              </Text>
              <Text style={[styles.subPrompt, { color: colors.subtle }]}>
                {t.auth.wizardStep3SubPrompt}
              </Text>

              {/* Password input */}
              <View
                style={[
                  styles.nativeInputWrapper,
                  {
                    backgroundColor: colors.surface,
                    borderColor: passwordReqs.minLength ? colors.primary : colors.hairline,
                  },
                ]}
              >
                <Lock size={20} color={passwordReqs.minLength ? colors.primary : colors.subtle} />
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
                    autoFocus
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

              {/* Confirm Password input */}
              <View
                style={[
                  styles.nativeInputWrapper,
                  {
                    marginTop: 12,
                    backgroundColor: colors.surface,
                    borderColor: isPasswordMatching ? colors.primary : colors.hairline,
                  },
                ]}
              >
                <Lock size={20} color={isPasswordMatching ? colors.primary : colors.subtle} />
                <View style={styles.inputInner}>
                  {!confirmPassword ? (
                    <Text
                      pointerEvents="none"
                      style={[styles.placeholderOverlay, { color: colors.subtle }]}
                    >
                      {t.auth.confirmPasswordPlaceholder}
                    </Text>
                  ) : null}
                  <TextInput
                    style={[styles.nativeTextInput, { color: colors.text }]}
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                    secureTextEntry={!showConfirmPassword}
                    autoCapitalize="none"
                    returnKeyType="done"
                    onSubmitEditing={isStep3Valid ? handleFinalSubmit : undefined}
                  />
                </View>
                <TouchableOpacity
                  onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  {showConfirmPassword ? (
                    <EyeOff size={18} color={colors.subtle} />
                  ) : (
                    <Eye size={18} color={colors.subtle} />
                  )}
                </TouchableOpacity>
              </View>

              {/* Realtime Password Complexity Checklist */}
              <PasswordComplexityChecklist
                password={password}
                confirmPassword={confirmPassword}
                showMatch={true}
              />

              {/* Terms consent checkbox (issue #251, parity with web) */}
              <TouchableOpacity
                onPress={() => setAgreeTerms((prev) => !prev)}
                activeOpacity={0.7}
                style={styles.termsRow}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: agreeTerms }}
              >
                <View
                  style={[
                    styles.termsCheckbox,
                    {
                      borderColor: agreeTerms ? colors.primary : colors.hairline,
                      backgroundColor: agreeTerms ? colors.primary : 'transparent',
                    },
                  ]}
                >
                  {agreeTerms && <Check size={13} color={colors.onPrimary} />}
                </View>
                <Text style={[styles.termsText, { color: colors.subtle, flex: 1, marginTop: 0 }]}>
                  {t.auth.termsAgreement}
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </AuthCard>
      </ScrollView>

      {/* Floating Bottom Navigation CTA */}
      <View
        style={[
          styles.bottomBar,
          {
            backgroundColor: colors.canvas,
            paddingBottom: Math.max(insets.bottom + 10, 20),
          },
        ]}
      >
        {step < 3 ? (
          (() => {
            const isStepReady =
              (step === 1 && isNameValid) || (step === 2 && isEmailValid);
            return (
              <TouchableOpacity
                onPress={handleNextStep}
                disabled={!isStepReady}
                activeOpacity={0.8}
                style={[
                  styles.primaryBtn,
                  {
                    backgroundColor: isStepReady ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.primaryBtnText,
                    { color: isStepReady ? colors.onPrimary : colors.subtle },
                  ]}
                >
                  {t.auth.continueBtn}
                </Text>
                <ArrowRight
                  size={18}
                  color={isStepReady ? colors.onPrimary : colors.subtle}
                />
              </TouchableOpacity>
            );
          })()
        ) : (
          <Button
            title={t.auth.registerAndVerifyOtp}
            onPress={handleFinalSubmit}
            loading={loading}
            disabled={!isStep3Valid}
          />
        )}

        <TouchableOpacity
          onPress={() => router.push('/(auth)/login')}
          style={styles.loginLinkRow}
          activeOpacity={0.7}
        >
          <Text style={[styles.linkSubText, { color: colors.subtle }]}>
            {t.auth.hasAccount}{' '}
          </Text>
          <Text style={[styles.linkHighlight, { color: colors.sage }]}>
            {t.auth.signInHere}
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
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  progressSegment: {
    width: 32,
    height: 4,
    borderRadius: 2,
  },
  stepBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 14,
    alignSelf: 'flex-start',
    marginBottom: 16,
  },
  stepBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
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
  stepContent: {
    gap: 8,
  },
  mainPrompt: {
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.6,
    lineHeight: 32,
    textAlign: 'center',
  },
  subPrompt: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 20,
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
  checklist: {
    marginTop: 14,
    gap: 8,
  },
  checkItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  checkText: {
    fontSize: 13,
    fontWeight: '500',
  },
  termsText: {
    fontSize: 12,
    lineHeight: 18,
    marginTop: 14,
  },
  termsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginTop: 14,
  },
  termsCheckbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  bottomBar: {
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: Platform.OS === 'ios' ? 34 : 20,
    gap: 12,
  },
  primaryBtn: {
    height: 52,
    borderRadius: 26,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: {
    fontSize: 16,
    fontWeight: '700',
  },
  loginLinkRow: {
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
