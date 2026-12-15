import React, { useState, useEffect, useMemo } from 'react';
import { Platform, View, StyleSheet, TouchableOpacity } from 'react-native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { Text, TextInput } from '../ui/UserTypography';
import { AlertCircle, CalendarDays, CheckCircle2, X } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { MobileUtilitySheetModal } from '../common/MobileUtilitySheetModal';
import { useThemeStore } from '../../stores/theme.store';
import { useLanguageStore } from '../../stores/language.store';
import { useAuthStore } from '../../stores/auth.store';

function formatDobDmy(d: Date): string {
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
}

function parseDobDmy(raw: string): Date | null {
  const trimmed = raw.trim();
  const dmyMatch = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!dmyMatch) return null;
  const day = Number(dmyMatch[1]);
  const month = Number(dmyMatch[2]);
  const year = Number(dmyMatch[3]);
  const currentYear = new Date().getFullYear();
  if (year < 1900 || year > currentYear || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const date = new Date(year, month - 1, day, 12, 0, 0, 0);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day ||
    date.getTime() > Date.now()
  ) {
    return null;
  }
  return date;
}

interface EditProfileModalProps {
  visible: boolean;
  onClose: () => void;
}

export function EditProfileModal({ visible, onClose }: EditProfileModalProps) {
  const { colors, resolvedTheme } = useThemeStore();
  const isDark = resolvedTheme === 'dark';
  const t = useLanguageStore((s) => s.t);
  const locale = useLanguageStore((s) => s.locale);
  const { user, updateProfile } = useAuthStore();
  const [displayName, setDisplayName] = useState('');
  const [handle, setHandle] = useState('');
  const [bio, setBio] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [isDobPickerOpen, setIsDobPickerOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (user && visible) {
      setDisplayName(user.profile?.displayName || user.email?.split('@')[0] || '');
      setHandle(user.profile?.handle || '');
      setBio(user.profile?.bio || '');
      setFormError(null);
      setSaveSuccess(null);
      setIsDobPickerOpen(false);
      const rawDob = user.profile?.dateOfBirth;
      if (rawDob) {
        const d = new Date(rawDob);
        if (!Number.isNaN(d.getTime())) {
          setDateOfBirth(formatDobDmy(d));
        } else {
          setDateOfBirth('');
        }
      } else {
        setDateOfBirth('');
      }
    }
  }, [user, visible]);

  const parsedSelectedDob = useMemo(() => parseDobDmy(dateOfBirth), [dateOfBirth]);

  const handleDobPickerChange = (event: DateTimePickerEvent, selectedDate?: Date) => {
    if (Platform.OS === 'android') {
      setIsDobPickerOpen(false);
    }
    if (event.type === 'set' && selectedDate) {
      void Haptics.selectionAsync();
      setDateOfBirth(formatDobDmy(selectedDate));
      if (formError) setFormError(null);
    }
  };

  const handleSaveProfile = async () => {
    setFormError(null);
    setSaveSuccess(null);
    const trimmedName = displayName.trim();
    if (!trimmedName || trimmedName.length < 2) {
      setFormError(t.validation.displayNameMinLength);
      return;
    }

    const cleanHandle = handle.trim().toLowerCase().replace(/^@+/, '');
    if (cleanHandle) {
      if (cleanHandle.length < 3) {
        setFormError(t.validation.userHandleMinLength);
        return;
      }
      if (cleanHandle.length > 30) {
        setFormError(t.validation.userHandleMaxLength);
        return;
      }
      if (!/^[a-z0-9_]+$/.test(cleanHandle)) {
        setFormError(t.validation.userHandleInvalid);
        return;
      }
    }

    let parsedDobIso: string | null = null;
    if (dateOfBirth.trim()) {
      const parsed = parseDobDmy(dateOfBirth);
      if (!parsed) {
        setFormError(t.common.unknownError);
        return;
      }
      parsedDobIso = parsed.toISOString();
    }

    try {
      setIsSubmitting(true);
      await updateProfile({
        displayName: trimmedName,
        handle: cleanHandle || undefined,
        bio: bio.trim() || null,
        dateOfBirth: parsedDobIso,
      });
      setSaveSuccess(t.auth.profileUpdatedSuccess);
      setTimeout(() => {
        setSaveSuccess(null);
        onClose();
      }, 650);
    } catch (err: any) {
      setFormError(err?.message || t.common.unknownError);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <MobileUtilitySheetModal
      visible={visible}
      title={t.auth.editProfile}
      submitLabel={t.common.save}
      onClose={onClose}
      onSubmit={handleSaveProfile}
      isSubmitting={isSubmitting}
      heightPreset="full"
      scrollable
    >
      {/* Inline Feedback Banners */}
      {formError && (
        <View
          style={[
            styles.feedbackBanner,
            { backgroundColor: `${colors.danger}15`, borderColor: `${colors.danger}40` },
          ]}
        >
          <AlertCircle size={15} color={colors.danger} />
          <Text style={[styles.feedbackText, { color: colors.danger }]}>{formError}</Text>
        </View>
      )}
      {saveSuccess && (
        <View
          style={[
            styles.feedbackBanner,
            { backgroundColor: `${colors.sage}18`, borderColor: `${colors.sage}40` },
          ]}
        >
          <CheckCircle2 size={15} color={colors.sage} />
          <Text style={[styles.feedbackText, { color: colors.sage }]}>{saveSuccess}</Text>
        </View>
      )}

      <View style={styles.formBody}>
            {/* Nickname / Handle Input */}
            <View style={styles.inputGroup}>
              <View style={styles.labelRow}>
                <Text style={[styles.inputLabel, { color: colors.text }]}>
                  {t.auth.handle}
                </Text>
                <Text style={[styles.counterText, { color: colors.subtle }]}>
                  {handle.replace(/^@+/, '').length}/30
                </Text>
              </View>
              <View
                style={[
                  styles.handleInputContainer,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.hairline,
                  },
                ]}
              >
                <Text style={[styles.atPrefix, { color: colors.sage }]}>@</Text>
                <TextInput
                  value={handle.replace(/^@+/, '')}
                  onChangeText={(val) => {
                    if (formError) setFormError(null);
                    setHandle(val.toLowerCase().replace(/[^a-z0-9_]/g, ''));
                  }}
                  placeholder={t.auth.handlePlaceholder.replace(/^.*:\s*/, '')}
                  placeholderTextColor={colors.subtle}
                  autoCapitalize="none"
                  autoCorrect={false}
                  maxLength={30}
                  style={[styles.handleTextInput, { color: colors.text }]}
                />
              </View>
            </View>

            {/* Display Name Input */}
            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, { color: colors.text }]}>
                {t.auth.displayName} <Text style={{ color: colors.coral }}>*</Text>
              </Text>
              <TextInput
                value={displayName}
                onChangeText={(val) => {
                  if (formError) setFormError(null);
                  setDisplayName(val);
                }}
                placeholder={t.auth.displayNamePlaceholder}
                placeholderTextColor={colors.subtle}
                maxLength={50}
                style={[
                  styles.textInput,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.hairline,
                    color: colors.text,
                  },
                ]}
              />
            </View>

            {/* Bio Input */}
            <View style={styles.inputGroup}>
              <View style={styles.labelRow}>
                <Text style={[styles.inputLabel, { color: colors.text }]}>
                  {t.auth.bio}
                </Text>
                <Text style={[styles.counterText, { color: colors.subtle }]}>
                  {bio.length}/300
                </Text>
              </View>
              <TextInput
                value={bio}
                onChangeText={setBio}
                placeholder={t.auth.bioPlaceholder}
                placeholderTextColor={colors.subtle}
                maxLength={300}
                multiline
                numberOfLines={3}
                style={[
                  styles.textAreaInput,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.hairline,
                    color: colors.text,
                  },
                ]}
              />
            </View>

            {/* Date of Birth Input (dd/mm/yyyy + native DateTimePicker) */}
            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, { color: colors.text }]}>
                {t.auth.dateOfBirth}
              </Text>
              <View
                style={[
                  styles.dobInputRow,
                  {
                    backgroundColor: colors.surface,
                    borderColor: isDobPickerOpen ? colors.primary : colors.hairline,
                  },
                ]}
              >
                <TextInput
                  value={dateOfBirth}
                  onChangeText={(val) => {
                    if (formError) setFormError(null);
                    const cleaned = val.replace(/[^0-9/]/g, '');
                    setDateOfBirth(cleaned);
                  }}
                  placeholder="dd/mm/yyyy"
                  placeholderTextColor={colors.subtle}
                  keyboardType="numbers-and-punctuation"
                  maxLength={10}
                  style={[styles.dobTextInput, { color: colors.text }]}
                />
                {dateOfBirth.length > 0 && (
                  <TouchableOpacity
                    onPress={() => {
                      void Haptics.selectionAsync();
                      setDateOfBirth('');
                    }}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    accessibilityLabel={t.common.close}
                    style={styles.dobIconBtn}
                  >
                    <X size={15} color={colors.subtle} />
                  </TouchableOpacity>
                )}
                {Platform.OS === 'ios' ? (
                  <DateTimePicker
                    value={parsedSelectedDob ?? new Date(2000, 0, 1)}
                    mode="date"
                    display="compact"
                    minimumDate={new Date(1900, 0, 1)}
                    maximumDate={new Date()}
                    accentColor={colors.primary}
                    themeVariant={isDark ? 'dark' : 'light'}
                    locale={locale === 'vi' ? 'vi-VN' : 'en-US'}
                    onChange={handleDobPickerChange}
                  />
                ) : (
                  <TouchableOpacity
                    onPress={() => {
                      void Haptics.selectionAsync();
                      setIsDobPickerOpen((prev) => !prev);
                    }}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    accessibilityRole="button"
                    accessibilityLabel={t.auth.dateOfBirth}
                    style={styles.dobIconBtn}
                  >
                    <CalendarDays
                      size={18}
                      color={isDobPickerOpen ? colors.primary : colors.subtle}
                    />
                  </TouchableOpacity>
                )}
              </View>

              {isDobPickerOpen && Platform.OS === 'android' && (
                <DateTimePicker
                  value={parsedSelectedDob ?? new Date(2000, 0, 1)}
                  mode="date"
                  display="default"
                  minimumDate={new Date(1900, 0, 1)}
                  maximumDate={new Date()}
                  onChange={handleDobPickerChange}
                />
              )}
            </View>
      </View>
    </MobileUtilitySheetModal>
  );
}

const styles = StyleSheet.create({
  formBody: {
    gap: 14,
  },
  avatarSection: {
    alignItems: 'center',
    gap: 12,
  },
  avatarBox: {
    width: 88,
    height: 88,
    borderRadius: 44,
    borderWidth: 2,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 4,
  },
  uploadAvatarBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  uploadAvatarBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  feedbackBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 20,
    marginBottom: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  feedbackText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
  },
  inputGroup: {
    gap: 6,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '700',
  },
  counterText: {
    fontSize: 11,
    fontWeight: '500',
  },
  textInput: {
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 14,
    fontWeight: '500',
  },
  handleInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    gap: 4,
  },
  atPrefix: {
    fontSize: 15,
    fontWeight: '700',
  },
  handleTextInput: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    paddingVertical: 0,
  },
  helperText: {
    fontSize: 11,
    lineHeight: 15,
    marginTop: 2,
  },
  textAreaInput: {
    height: 80,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingTop: 10,
    fontSize: 14,
    fontWeight: '500',
    textAlignVertical: 'top',
  },
  dobInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingLeft: 14,
    paddingRight: 8,
    minHeight: 44,
  },
  dobTextInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 10,
  },
  dobIconBtn: {
    padding: 6,
  },
  dobPickerCard: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 8,
    marginTop: 4,
    overflow: 'hidden',
  },
  dobDoneBtn: {
    alignSelf: 'flex-end',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 10,
    marginTop: 4,
  },
  dobDoneText: {
    fontSize: 13,
    fontWeight: '600',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 14,
    borderTopWidth: 1,
  },
  cancelBtn: {
    flex: 1,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  saveBtn: {
    flex: 1.6,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  saveBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
