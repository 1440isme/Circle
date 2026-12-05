import React, { useState } from 'react';
import { mobileIconButtonStyle, webUserRadius } from '../ui/control-styles';
import {
  Modal,
  View,
  TouchableOpacity,
  StyleSheet,
  Platform,
  KeyboardAvoidingView,
  ActivityIndicator,
} from 'react-native';
import { Text, TextInput } from '../ui/UserTypography';
import { BlurView } from 'expo-blur';
import { X, AlertCircle, Clock } from 'lucide-react-native';
import { useThemeStore } from '../../stores/theme.store';
import { useLanguageStore } from '../../stores/language.store';
import { useCircleStore } from '../../stores/circle.store';
import { getGlassTheme } from '../../constants/glass-theme';
import { useJoinCircleMutation } from '../../hooks/use-circle-queries';
import { useEdgeSwipeDismiss } from '../../hooks/use-edge-swipe';
import { createCircleSchemas, extractInviteCode } from '@circle/shared';

export function JoinCircleModal() {
  const { colors, resolvedTheme, uiStyle } = useThemeStore();
  const t = useLanguageStore((s) => s.t);
  const locale = useLanguageStore((s) => s.locale);
  const isDark = resolvedTheme === 'dark';
  const glassTheme = getGlassTheme(isDark, uiStyle);

  const visible = useCircleStore((s) => s.joinModalVisible);
  const setVisible = useCircleStore((s) => s.setJoinModalVisible);
  const setCreateModalVisible = useCircleStore((s) => s.setCreateModalVisible);

  const [inviteCode, setInviteCode] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [pendingNotice, setPendingNotice] = useState<string | null>(null);

  const joinCircleMutation = useJoinCircleMutation();

  const handleClose = () => {
    setInviteCode('');
    setFieldError(null);
    setServerError(null);
    setPendingNotice(null);
    setVisible(false);
  };

  const edgePan = useEdgeSwipeDismiss({ onDismiss: handleClose });

  const handleCodeChange = (text: string) => {
    const formatted = extractInviteCode(text);
    setInviteCode(formatted);
    if (fieldError) setFieldError(null);
    if (serverError) setServerError(null);
    if (pendingNotice) setPendingNotice(null);
  };

  const handleSubmit = async () => {
    setFieldError(null);
    setServerError(null);
    setPendingNotice(null);

    const schemas = createCircleSchemas(locale);
    const parsed = schemas.joinCircleSchema.safeParse({ inviteCode });

    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      setFieldError(issue?.message || t.validation.circleInviteCodeRequired);
      return;
    }

    try {
      const res = await joinCircleMutation.mutateAsync({
        inviteCode: parsed.data.inviteCode,
      });
      if (res?.isPending) {
        setPendingNotice(t.circle.joinRequestSent);
      } else {
        handleClose();
      }
    } catch (err: any) {
      setServerError(err?.message || t.circle.inviteCodeNotFound);
    }
  };

  const canSubmit = inviteCode.trim().length >= 4;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.modalOverlay}
      >
        {uiStyle === 'glass' && (
          <BlurView
            intensity={glassTheme.blur.intensity}
            tint={glassTheme.blur.tint}
            style={StyleSheet.absoluteFill}
          />
        )}

        <View
          {...edgePan.panHandlers}
          style={[
            styles.dialogContainer,
            {
              backgroundColor: glassTheme.colors.glassBgSheet,
              borderColor:
                uiStyle === 'glass' ? glassTheme.colors.glassBorder : colors.hairline,
            },
          ]}
        >
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.headerTextGroup}>
                <Text style={[styles.title, { color: colors.text }]}>
                  {t.circle.joinModalTitle}
                </Text>
              </View>
            </View>
            <TouchableOpacity
              onPress={handleClose}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              style={mobileIconButtonStyle(colors)}
              accessibilityLabel={t.common.close}
            >
              <X size={18} color={colors.subtle} />
            </TouchableOpacity>
          </View>

          {/* Server Error Banner */}
          {serverError && (
            <View
              style={[
                styles.errorBanner,
                {
                  backgroundColor: `${colors.danger}15`,
                  borderColor: `${colors.danger}35`,
                },
              ]}
            >
              <AlertCircle size={16} color={colors.danger} />
              <Text style={[styles.errorBannerText, { color: colors.danger }]}>
                {serverError}
              </Text>
            </View>
          )}

          {/* Input field */}
          <View style={styles.inputGroup}>
            {pendingNotice ? (
              <View
                style={{
                  alignItems: 'center',
                  gap: 10,
                  paddingVertical: 12,
                }}
              >
                <View
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: 24,
                    backgroundColor: `${colors.warning}18`,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Clock size={22} color={colors.warning} />
                </View>
                <Text style={[styles.label, { color: colors.text, textAlign: 'center' }]}>
                  {t.circle.privacyPrivate}
                </Text>
                <Text style={{ fontSize: 13, color: colors.subtle, textAlign: 'center', lineHeight: 19 }}>
                  {pendingNotice}
                </Text>
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={handleClose}
                  style={[styles.submitBtn, { backgroundColor: colors.primary, width: '100%', marginTop: 6 }]}
                >
                  <Text style={[styles.submitBtnText, { color: colors.onPrimary }]}>
                    {t.common.confirm}
                  </Text>
                </TouchableOpacity>
              </View>
            ) : (
              <>
            <Text style={[styles.label, { color: colors.text }]}>
              {t.circle.inviteCodeLabel}
            </Text>
            <TextInput
              value={inviteCode}
              onChangeText={handleCodeChange}
              maxLength={200}
              autoCapitalize="characters"
              placeholder={t.circle.inviteCodePlaceholder}
              placeholderTextColor={colors.subtle}
              style={[
                styles.input,
                {
                  backgroundColor: colors.surface,
                  borderColor: fieldError ? colors.danger : colors.hairline,
                  color: colors.text,
                },
              ]}
            />
            {fieldError ? (
              <Text style={[styles.fieldErrorText, { color: colors.danger }]}>
                {fieldError}
              </Text>
            ) : null}
              </>
            )}
          </View>

          {/* Action buttons */}
          {!pendingNotice && (
          <View style={styles.footer}>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => {
                handleClose();
                setCreateModalVisible(true);
              }}
              style={styles.switchLinkBtn}
            >
              <Text style={[styles.switchLinkText, { color: colors.subtle }]}>
                {t.circle.dontHaveCircleYet}{' '}
                <Text style={{ color: colors.sage, fontWeight: '700' }}>
                  {t.nav.createCircle}
                </Text>
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              disabled={!canSubmit || joinCircleMutation.isPending}
              onPress={handleSubmit}
              style={[
                styles.submitBtn,
                {
                  backgroundColor:
                    canSubmit && !joinCircleMutation.isPending
                      ? colors.primary
                      : colors.border,
                },
              ]}
            >
              {joinCircleMutation.isPending ? (
                <ActivityIndicator color={colors.onPrimary} size="small" />
              ) : (
                <Text
                  style={[
                    styles.submitBtnText,
                    { color: canSubmit ? colors.onPrimary : colors.subtle },
                  ]}
                >
                  {t.circle.joinCircleBtn}
                </Text>
              )}
            </TouchableOpacity>
          </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    padding: 20,
  },
  dialogContainer: {
    width: '100%',
    maxWidth: 448,
    borderRadius: webUserRadius.dialog,
    borderWidth: 1,
    padding: 22,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 24,
    elevation: 20,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextGroup: {
    flex: 1,
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 16,
  },
  errorBannerText: {
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
  },
  inputGroup: {
    gap: 8,
    marginBottom: 20,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
  },
  input: {
    height: 52,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 16,
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: 2,
    textAlign: 'center',
  },
  fieldErrorText: {
    fontSize: 12,
    fontWeight: '600',
  },
  footer: {
    gap: 12,
  },
  switchLinkBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  switchLinkText: {
    fontSize: 12,
  },
  submitBtn: {
    width: '100%',
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
});
