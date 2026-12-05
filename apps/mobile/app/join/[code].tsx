import React, { useState } from 'react';
import { View, Image, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Users, Lock, Globe, CheckCircle2, Clock, AlertCircle, X } from 'lucide-react-native';
import { extractInviteCode } from '@circle/shared';
import { Text } from '../../src/components/ui/UserTypography';
import { useThemeStore } from '../../src/stores/theme.store';
import { useLanguageStore } from '../../src/stores/language.store';
import {
  useCircleInvitePreviewQuery,
  useJoinCircleMutation,
} from '../../src/hooks/use-circle-queries';

export default function JoinCircleByLinkScreen() {
  const params = useLocalSearchParams<{ code?: string }>();
  const router = useRouter();
  const { colors } = useThemeStore();
  const t = useLanguageStore((s) => s.t);
  const joinMutation = useJoinCircleMutation();

  const rawCode = typeof params?.code === 'string' ? extractInviteCode(params.code) : '';
  const {
    data: preview,
    isLoading: isLoadingPreview,
    error: previewError,
  } = useCircleInvitePreviewQuery(rawCode || null);

  const [status, setStatus] = useState<'ready' | 'joined' | 'pending' | 'error'>(
    rawCode ? 'ready' : 'error',
  );
  const [circleName, setCircleName] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string>(
    rawCode ? '' : t.circle.inviteCodeNotFound,
  );

  const handleClose = () => {
    router.replace('/(tabs)' as any);
  };

  const handleJoin = async () => {
    if (!rawCode || joinMutation.isPending) return;
    setErrorMessage('');
    try {
      const result = await joinMutation.mutateAsync({ inviteCode: rawCode });
      setCircleName(result?.name || preview?.name || '');
      if (result?.isPending) {
        setStatus('pending');
      } else {
        setStatus('joined');
        setTimeout(() => {
          router.replace('/(tabs)' as any);
        }, 700);
      }
    } catch (err: any) {
      setStatus('error');
      setErrorMessage(err?.message || t.circle.actionFailed);
    }
  };

  const resolvedError =
    status === 'error'
      ? errorMessage
      : previewError
        ? (previewError as Error).message || t.circle.inviteCodeNotFound
        : '';

  return (
    <View style={[styles.backdrop, { backgroundColor: colors.canvas }]}>
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.hairline },
        ]}
      >
        <TouchableOpacity
          activeOpacity={0.7}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          onPress={handleClose}
          accessibilityLabel={t.common.close}
          style={[styles.closeBtn, { backgroundColor: colors.wash }]}
        >
          <X size={16} color={colors.text} />
        </TouchableOpacity>

        {status === 'ready' && isLoadingPreview && (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={[styles.desc, { color: colors.subtle }]}>{t.common.loading}</Text>
          </View>
        )}

        {status === 'ready' && !isLoadingPreview && !resolvedError && (
          <>
            {preview?.avatarUrl ? (
              <Image
                source={{ uri: preview.avatarUrl }}
                style={[styles.avatarImg, { borderColor: colors.hairline }]}
              />
            ) : (
              <View style={[styles.iconCircle, { backgroundColor: `${colors.primary}18` }]}>
                <Users size={26} color={colors.primary} />
              </View>
            )}

            <Text style={[styles.title, { color: colors.text }]}>
              {preview?.name || t.circle.joinCircleBtn}
            </Text>

            {preview ? (
              <View style={styles.metaRow}>
                <View style={[styles.metaPill, { backgroundColor: colors.wash }]}>
                  {preview.isPrivate ? (
                    <Lock size={12} color={colors.subtle} />
                  ) : (
                    <Globe size={12} color={colors.subtle} />
                  )}
                  <Text style={[styles.metaPillText, { color: colors.subtle }]}>
                    {preview.isPrivate ? t.circle.privacyPrivate : t.circle.privacyPublic}
                  </Text>
                </View>
                <View style={[styles.metaPill, { backgroundColor: colors.wash }]}>
                  <Users size={12} color={colors.subtle} />
                  <Text style={[styles.metaPillText, { color: colors.subtle }]}>
                    {preview.memberCount}/{preview.maxMembers}
                  </Text>
                </View>
              </View>
            ) : null}

            <View
              style={[
                styles.codeBox,
                { backgroundColor: colors.wash, borderColor: colors.hairline },
              ]}
            >
              <Text style={[styles.codeLabel, { color: colors.subtle }]}>
                {t.circle.inviteCodeLabel}
              </Text>
              <Text style={[styles.codeValue, { color: colors.text }]}>{rawCode}</Text>
            </View>

            <TouchableOpacity
              activeOpacity={0.85}
              disabled={joinMutation.isPending}
              onPress={handleJoin}
              style={[
                styles.primaryBtn,
                { backgroundColor: colors.primary, opacity: joinMutation.isPending ? 0.65 : 1 },
              ]}
            >
              {joinMutation.isPending ? (
                <ActivityIndicator size="small" color={colors.onPrimary} />
              ) : (
                <Text style={[styles.primaryBtnText, { color: colors.onPrimary }]}>
                  {preview?.isPrivate ? t.circle.sendJoinRequest : t.circle.joinCircleBtn}
                </Text>
              )}
            </TouchableOpacity>
          </>
        )}

        {status === 'joined' && (
          <>
            <View style={[styles.iconCircle, { backgroundColor: `${colors.success}18` }]}>
              <CheckCircle2 size={26} color={colors.success} />
            </View>
            <Text style={[styles.title, { color: colors.text }]}>
              {circleName || t.circle.joinSuccess}
            </Text>
            <Text style={[styles.desc, { color: colors.subtle }]}>{t.circle.joinSuccess}</Text>
          </>
        )}

        {status === 'pending' && (
          <>
            <View style={[styles.iconCircle, { backgroundColor: `${colors.warning}18` }]}>
              <Clock size={26} color={colors.warning} />
            </View>
            <Text style={[styles.title, { color: colors.text }]}>
              {circleName || t.circle.joinRequestSent}
            </Text>
            <Text style={[styles.desc, { color: colors.subtle }]}>{t.circle.joinRequestSent}</Text>
          </>
        )}

        {resolvedError && (status === 'error' || status === 'ready') ? (
          <>
            <View style={[styles.iconCircle, { backgroundColor: `${colors.danger}18` }]}>
              <AlertCircle size={26} color={colors.danger} />
            </View>
            <Text style={[styles.title, { color: colors.text }]}>{t.circle.actionFailed}</Text>
            <Text style={[styles.desc, { color: colors.subtle }]}>{resolvedError}</Text>
          </>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    borderRadius: 22,
    padding: 24,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    gap: 12,
  },
  loadingWrap: {
    paddingVertical: 28,
    alignItems: 'center',
    gap: 12,
  },
  closeBtn: {
    position: 'absolute',
    top: 14,
    right: 14,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImg: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 1,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
  },
  desc: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  metaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  metaPillText: {
    fontSize: 12,
    fontWeight: '600',
  },
  codeBox: {
    width: '100%',
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 10,
    paddingHorizontal: 16,
    alignItems: 'center',
    gap: 2,
  },
  codeLabel: {
    fontSize: 12,
  },
  codeValue: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 2,
  },
  primaryBtn: {
    marginTop: 4,
    width: '100%',
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
});
