import React, { useState } from 'react';
import { View, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Users, Lock, Globe, CheckCircle2, Clock, AlertCircle, X, RefreshCw } from 'lucide-react-native';
import { extractInviteCode } from '@circle/shared';
import { Text } from '../../src/components/ui/UserTypography';
import { Avatar } from '../../src/components/ui/Avatar';
import { useThemeStore } from '../../src/stores/theme.store';
import { useLanguageStore } from '../../src/stores/language.store';
import { useAuthStore } from '../../src/stores/auth.store';
import { useCircleStore } from '../../src/stores/circle.store';
import {
  useCircleInvitePreviewQuery,
  useJoinCircleMutation,
} from '../../src/hooks/use-circle-queries';

export default function JoinCircleByLinkScreen() {
  const params = useLocalSearchParams<{ code?: string }>();
  const router = useRouter();
  const { colors } = useThemeStore();
  const t = useLanguageStore((s) => s.t);
  const user = useAuthStore((s) => s.user);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const setActiveCircle = useCircleStore((s) => s.setActiveCircle);
  const joinMutation = useJoinCircleMutation();

  const rawCode = typeof params?.code === 'string' ? extractInviteCode(params.code) : '';
  const {
    data: preview,
    isLoading: isLoadingPreview,
    error: previewError,
    refetch: refetchPreview,
  } = useCircleInvitePreviewQuery(rawCode || null, user?.id || 'anon');

  const [status, setStatus] = useState<'ready' | 'joined' | 'pending' | 'error'>(
    rawCode ? 'ready' : 'error',
  );
  const [circleName, setCircleName] = useState<string>('');
  const [joinedCircleId, setJoinedCircleId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string>(
    rawCode ? '' : t.circle.inviteCodeNotFound,
  );

  const navigateToCircle = (circleId: string) => {
    router.replace({
      pathname: '/circle/[id]' as any,
      params: { id: circleId, tab: 'chat' },
    });
  };

  const handleClose = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)' as any);
    }
  };

  const handleOpenExistingCircle = () => {
    if (preview?.circleId) {
      setActiveCircle({
        id: preview.circleId,
        name: preview.name,
        avatarUrl: preview.avatarUrl ?? null,
        inviteCode: rawCode,
        isPrivate: preview.isPrivate,
        maxMembers: preview.maxMembers,
        memberCount: preview.memberCount,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      } as any);
      navigateToCircle(preview.circleId);
    } else {
      router.replace('/(tabs)' as any);
    }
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
        setJoinedCircleId(result?.id || null);
        setStatus('joined');
        setTimeout(() => {
          if (result?.id) {
            navigateToCircle(result.id);
          } else {
            router.replace('/(tabs)' as any);
          }
        }, 700);
      }
    } catch (err: any) {
      setStatus('error');
      setErrorMessage(err?.message || t.circle.actionFailed);
    }
  };

  const handleRetry = () => {
    setStatus(rawCode ? 'ready' : 'error');
    setErrorMessage('');
    void refetchPreview();
  };

  const resolvedError =
    status === 'error'
      ? errorMessage
      : previewError
        ? (previewError as Error).message || t.circle.inviteCodeNotFound
        : '';

  const isAlreadyMember = isAuthenticated && preview?.membershipStatus === 'ACTIVE';
  const isAlreadyPending = isAuthenticated && preview?.membershipStatus === 'PENDING';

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
            <Avatar
              name={preview?.name}
              src={preview?.avatarUrl}
              size={64}
              variant="circle"
              style={{ borderWidth: 1, borderColor: colors.hairline }}
            />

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

            {isAlreadyMember ? (
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={handleOpenExistingCircle}
                style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
              >
                <Text style={[styles.primaryBtnText, { color: colors.onPrimary }]}>
                  {t.circle.openCircleBtn}
                </Text>
              </TouchableOpacity>
            ) : isAlreadyPending ? (
              <View
                style={[
                  styles.pendingPill,
                  { backgroundColor: colors.wash, borderColor: colors.hairline },
                ]}
              >
                <Clock size={16} color={colors.warning} />
                <Text style={[styles.pendingPillText, { color: colors.subtle }]}>
                  {t.circle.joinRequestPendingStatus}
                </Text>
              </View>
            ) : (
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
            )}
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
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() =>
                joinedCircleId ? navigateToCircle(joinedCircleId) : router.replace('/(tabs)' as any)
              }
              style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
            >
              <Text style={[styles.primaryBtnText, { color: colors.onPrimary }]}>
                {t.circle.openCircleBtn}
              </Text>
            </TouchableOpacity>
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
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={handleClose}
              style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
            >
              <Text style={[styles.primaryBtnText, { color: colors.onPrimary }]}>
                {t.common.back}
              </Text>
            </TouchableOpacity>
          </>
        )}

        {resolvedError && (status === 'error' || status === 'ready') ? (
          <>
            <View style={[styles.iconCircle, { backgroundColor: `${colors.danger}18` }]}>
              <AlertCircle size={26} color={colors.danger} />
            </View>
            <Text style={[styles.title, { color: colors.text }]}>{t.circle.actionFailed}</Text>
            <Text style={[styles.desc, { color: colors.subtle }]}>{resolvedError}</Text>
            <View style={styles.actionStack}>
              {rawCode ? (
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={handleRetry}
                  style={[styles.primaryBtn, styles.inlineBtn, { backgroundColor: colors.primary }]}
                >
                  <RefreshCw size={16} color={colors.onPrimary} />
                  <Text style={[styles.primaryBtnText, { color: colors.onPrimary }]}>
                    {t.common.retry}
                  </Text>
                </TouchableOpacity>
              ) : null}
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={handleClose}
                style={[
                  styles.secondaryBtn,
                  { backgroundColor: colors.wash, borderColor: colors.hairline },
                ]}
              >
                <Text style={[styles.secondaryBtnText, { color: colors.text }]}>
                  {t.common.back}
                </Text>
              </TouchableOpacity>
            </View>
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
  inlineBtn: {
    flexDirection: 'row',
    gap: 8,
  },
  primaryBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
  pendingPill: {
    marginTop: 4,
    width: '100%',
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 13,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  pendingPillText: {
    fontSize: 15,
    fontWeight: '600',
  },
  actionStack: {
    width: '100%',
    gap: 8,
  },
  secondaryBtn: {
    width: '100%',
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontSize: 15,
    fontWeight: '600',
  },
});
