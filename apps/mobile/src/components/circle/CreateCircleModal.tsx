import React, { useState } from 'react';
import { mobileIconButtonStyle, webUserRadius } from '../ui/control-styles';
import {
  Modal,
  View,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Platform,
  KeyboardAvoidingView,
  ActivityIndicator,
  Switch,
} from 'react-native';
import { Text, TextInput } from '../ui/UserTypography';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  X,
  Globe,
  Lock,
  AlertCircle,
} from 'lucide-react-native';
import { useThemeStore } from '../../stores/theme.store';
import { useLanguageStore } from '../../stores/language.store';
import { useCircleStore } from '../../stores/circle.store';
import { getGlassTheme } from '../../constants/glass-theme';
import { useCreateCircleMutation } from '../../hooks/use-circle-queries';
import { useEdgeSwipeDismiss } from '../../hooks/use-edge-swipe';
import { CIRCLE_MAX_MEMBERS, createCircleSchemas } from '@circle/shared';
import { PublicUserEntity } from '@circle/types';
import { CircleMemberPicker } from './CircleMemberPicker';

export function CreateCircleModal() {
  const { colors, resolvedTheme, uiStyle } = useThemeStore();
  const t = useLanguageStore((s) => s.t);
  const locale = useLanguageStore((s) => s.locale);
  const isDark = resolvedTheme === 'dark';
  const glassTheme = getGlassTheme(isDark, uiStyle);
  const insets = useSafeAreaInsets();

  const visible = useCircleStore((s) => s.createModalVisible);
  const setVisible = useCircleStore((s) => s.setCreateModalVisible);
  const setJoinModalVisible = useCircleStore((s) => s.setJoinModalVisible);

  const [name, setName] = useState('');
  const [isPrivate, setIsPrivate] = useState(false);
  const [selectedUsers, setSelectedUsers] = useState<PublicUserEntity[]>([]);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);

  const createCircleMutation = useCreateCircleMutation();

  const handleClose = () => {
    setName('');
    setIsPrivate(false);
    setSelectedUsers([]);
    setFieldErrors({});
    setServerError(null);
    setVisible(false);
  };

  const edgePan = useEdgeSwipeDismiss({ onDismiss: handleClose });

  const selectedFriendIds = selectedUsers.map((u) => u.id);

  const handleSubmit = async () => {
    setServerError(null);
    setFieldErrors({});

    const { createCircleSchema } = createCircleSchemas(locale);
    const payload = {
      name: name.trim(),
      ...(selectedFriendIds.length > 0 ? { memberIds: selectedFriendIds } : {}),
      isPrivate,
      maxMembers: CIRCLE_MAX_MEMBERS,
    };

    const validationResult = createCircleSchema.safeParse(payload);
    if (!validationResult.success) {
      const errMap: Record<string, string> = {};
      validationResult.error.issues.forEach((err) => {
        const fieldName = err.path[0] as string;
        if (fieldName && !errMap[fieldName]) {
          errMap[fieldName] = err.message;
        }
      });
      setFieldErrors(errMap);
      return;
    }

    try {
      await createCircleMutation.mutateAsync(validationResult.data);
      handleClose();
    } catch (err: any) {
      setServerError(err?.message || t.circle.createError);
    }
  };

  const canSubmit = name.trim().length >= 2 && selectedFriendIds.length <= CIRCLE_MAX_MEMBERS - 1;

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
            styles.sheetContainer,
            {
              backgroundColor: glassTheme.colors.glassBgSheet,
              borderColor:
                uiStyle === 'glass' ? glassTheme.colors.glassBorder : colors.hairline,
              paddingBottom: Math.max(insets.bottom, 24),
            },
          ]}
        >
          {/* Sheet Handle */}
          <View style={[styles.sheetHandle, { backgroundColor: colors.hairline }]} />

          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.headerTextGroup}>
                <Text style={[styles.title, { color: colors.text }]}>
                  {t.circle.createTitle}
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

          {/* Error Banner */}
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

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
          >
            {/* Field: Name */}
            <View style={styles.formGroup}>
              <View style={styles.labelRow}>
                <Text style={[styles.label, { color: colors.text }]}>
                  {t.circle.nameLabel} <Text style={{ color: colors.danger }}>*</Text>
                </Text>
                <Text style={[styles.hintText, { color: colors.subtle }]}>
                  {name.length}/40
                </Text>
              </View>
              <TextInput
                value={name}
                onChangeText={(val) => {
                  setName(val);
                  if (fieldErrors.name) {
                    setFieldErrors((prev) => ({ ...prev, name: '' }));
                  }
                }}
                maxLength={40}
                placeholder={t.circle.namePlaceholder}
                placeholderTextColor={colors.subtle}
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.surface,
                    borderColor: fieldErrors.name ? colors.danger : colors.hairline,
                    color: colors.text,
                  },
                ]}
              />
              {fieldErrors.name ? (
                <Text style={[styles.fieldErrorText, { color: colors.danger }]}>
                  {fieldErrors.name}
                </Text>
              ) : null}
            </View>

            {/* Field: Require Approval Toggle */}
            <View
              style={[
                styles.approvalCard,
                {
                  backgroundColor: colors.surface,
                  borderColor: isPrivate ? colors.sage : colors.hairline,
                },
              ]}
            >
              <View style={styles.approvalLeft}>
                {isPrivate ? (
                  <Lock size={20} color={colors.sage} />
                ) : (
                  <Globe size={20} color={colors.sage} />
                )}
                <View style={styles.approvalTextGroup}>
                  <Text style={[styles.approvalTitle, { color: colors.text }]}>
                    {t.circle.requireApprovalTitle}
                  </Text>
                </View>
              </View>
              <Switch
                value={isPrivate}
                onValueChange={setIsPrivate}
                trackColor={{ false: colors.hairline, true: colors.primary }}
              />
            </View>

            {/* Field: Member Selector */}
            <CircleMemberPicker
              label={t.circle.selectFriendsLabel}
              selectedUsers={selectedUsers}
              onChange={(users) => {
                setSelectedUsers(users);
                if (fieldErrors.name) {
                  setFieldErrors((prev) => ({ ...prev, name: '' }));
                }
              }}
              maxSelectable={CIRCLE_MAX_MEMBERS - 1}
              onLimitReached={() =>
                setServerError(
                  t.circle.memberSelectionLimit.replace('{max}', String(CIRCLE_MAX_MEMBERS - 1)),
                )
              }
              isOpen={visible}
            />
          </ScrollView>

          {/* Action Buttons */}
          <View style={styles.footer}>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => {
                handleClose();
                setJoinModalVisible(true);
              }}
              style={styles.switchLinkBtn}
            >
              <Text style={[styles.switchLinkText, { color: colors.subtle }]}>
                {t.circle.alreadyHaveInviteCode}{' '}
                <Text style={{ color: colors.sage, fontWeight: '700' }}>
                  {t.home.joinWithCodeBtn}
                </Text>
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              disabled={!canSubmit || createCircleMutation.isPending}
              onPress={handleSubmit}
              style={[
                styles.submitBtn,
                {
                  backgroundColor:
                    canSubmit && !createCircleMutation.isPending
                      ? colors.primary
                      : colors.border,
                },
              ]}
            >
              {createCircleMutation.isPending ? (
                <ActivityIndicator color={colors.onPrimary} size="small" />
              ) : (
                <Text
                  style={[
                    styles.submitBtnText,
                    { color: canSubmit ? colors.onPrimary : colors.subtle },
                  ]}
                >
                  {t.circle.createCircleSubmitBtn}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
  },
  sheetContainer: {
    width: '100%',
    maxWidth: 512,
    borderRadius: webUserRadius.dialog,
    borderWidth: 1,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: Platform.OS === 'ios' ? 36 : 24,
    maxHeight: '90%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 20,
  },
  sheetHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 16,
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
    fontSize: 18,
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
    marginBottom: 14,
  },
  errorBannerText: {
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
  },
  scrollContent: {
    gap: 18,
    paddingBottom: 10,
  },
  formGroup: {
    gap: 8,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
  },
  hintText: {
    fontSize: 12,
    fontWeight: '500',
  },
  input: {
    height: 48,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 16,
    fontSize: 14,
  },
  fieldErrorText: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  approvalCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: 18,
    borderWidth: 1.2,
    gap: 12,
  },
  approvalLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  approvalIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  approvalTextGroup: {
    flex: 1,
    gap: 2,
  },
  approvalTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  approvalDesc: {
    fontSize: 11,
    lineHeight: 15,
  },
  friendSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  counterBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  counterText: {
    fontSize: 11,
    fontWeight: '700',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 42,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    height: '100%',
  },
  emptyFriendsBox: {
    padding: 16,
    borderRadius: 14,
    alignItems: 'center',
  },
  emptyFriendsText: {
    fontSize: 12,
    fontWeight: '500',
  },
  friendListContainer: {
    maxHeight: 160,
    gap: 8,
  },
  friendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 10,
    borderRadius: 16,
    borderWidth: 1,
  },
  friendLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  avatarPlaceholder: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 13,
    fontWeight: '700',
  },
  friendInfo: {
    flex: 1,
  },
  friendName: {
    fontSize: 13,
    fontWeight: '600',
  },
  friendHandle: {
    fontSize: 11,
    fontWeight: '600',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    marginTop: 1,
  },
  friendEmail: {
    fontSize: 11,
    fontWeight: '400',
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 7,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    gap: 12,
    paddingTop: 16,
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
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  selectedChipsScroll: {
    flexDirection: 'row',
    gap: 6,
    paddingVertical: 2,
  },
  selectedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 1,
  },
  selectedChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  recentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    paddingTop: 2,
  },
  recentHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  recentHeaderText: {
    fontSize: 11,
    fontWeight: '600',
  },
  recentClearText: {
    fontSize: 11,
    fontWeight: '600',
  },
  removeRecentBtn: {
    padding: 4,
  },
});
