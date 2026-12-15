import React, { useEffect, useState } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Switch,
} from 'react-native';
import { Text, TextInput } from '../ui/UserTypography';
import { MobileUtilitySheetModal } from '../common/MobileUtilitySheetModal';
import * as Haptics from 'expo-haptics';
import { Plus, Trash2, AlertCircle, Lock } from 'lucide-react-native';
import { useThemeStore } from '../../stores/theme.store';
import { useLanguageStore } from '../../stores/language.store';
import { createPollApi, updatePollApi } from '../../services/circle-tools.service';
import { getDefaultPollDeadlineIso, hasPollEnded, getUiExt, MAX_POLL_OPTIONS, getPollQuickTemplates } from '@circle/shared';
import { MobileDateTimePickerField } from '../common/MobileDateTimePickerField';
import { GroupPollEntity, UpdatePollInput } from '@circle/types';

import { MOBILE_PALETTE } from '../../constants/theme';

export interface MobilePollEditorTarget {
  poll: GroupPollEntity;
  contentLocked: boolean;
}

interface MobileCreatePollModalProps {
  visible: boolean;
  onClose: () => void;
  circleId: string;
  editingPoll?: MobilePollEditorTarget | null;
  onPollCreated?: (poll: GroupPollEntity) => Promise<void> | void;
  onPollUpdated?: (poll: GroupPollEntity) => void;
}

export const MobileCreatePollModal: React.FC<MobileCreatePollModalProps> = ({
  visible,
  onClose,
  circleId,
  editingPoll = null,
  onPollCreated,
  onPollUpdated,
}) => {
  const { colors, resolvedTheme } = useThemeStore();
  const isDark = resolvedTheme === 'dark';
  const { t, locale } = useLanguageStore();

  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState<string[]>(['', '']);
  const [isMultipleChoice, setIsMultipleChoice] = useState(false);
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [deadline, setDeadline] = useState<Date>(() => new Date(getDefaultPollDeadlineIso()));
  const [initialDeadlineMs, setInitialDeadlineMs] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [selectedTemplateIndex, setSelectedTemplateIndex] = useState<number | null>(null);

  useEffect(() => {
    if (!visible) return;
    setFormError(null);
    setSelectedTemplateIndex(null);
    if (editingPoll) {
      setQuestion(editingPoll.poll.question);
      setOptions(editingPoll.poll.options.map((o) => o.optionText));
      setIsMultipleChoice(Boolean(editingPoll.poll.isMultipleChoice));
      setIsAnonymous(Boolean(editingPoll.poll.isAnonymous));
      const d = editingPoll.poll.deadline
        ? new Date(editingPoll.poll.deadline)
        : new Date(getDefaultPollDeadlineIso());
      setDeadline(d);
      setInitialDeadlineMs(editingPoll.poll.deadline ? d.getTime() : null);
    } else {
      setQuestion('');
      setOptions(['', '']);
      setIsMultipleChoice(false);
      setIsAnonymous(false);
      setDeadline(new Date(getDefaultPollDeadlineIso()));
      setInitialDeadlineMs(null);
    }
  }, [visible, editingPoll]);

  const editEnded = Boolean(editingPoll && hasPollEnded(editingPoll.poll));
  const contentLocked = Boolean(editingPoll?.contentLocked);
  const lockedOptionCount = contentLocked && editingPoll ? editingPoll.poll.options.length : 0;

  const handleApplyQuickTemplate = (tpl: { question: string; options: string[] }, idx: number) => {
    void Haptics.selectionAsync();
    setFormError(null);
    if (selectedTemplateIndex === idx) {
      setSelectedTemplateIndex(null);
      setQuestion('');
      setOptions(['', '']);
      return;
    }
    setSelectedTemplateIndex(idx);
    setQuestion(tpl.question);
    setOptions([...tpl.options]);
  };

  const handleClose = () => {
    setFormError(null);
    onClose();
  };

  const handleAddOption = () => {
    if (options.length < MAX_POLL_OPTIONS) {
      void Haptics.selectionAsync();
      setFormError(null);
      setOptions([...options, '']);
    }
  };

  const handleRemoveOption = (index: number) => {
    if (contentLocked) {
      if (index >= lockedOptionCount) {
        void Haptics.selectionAsync();
        setFormError(null);
        setOptions(options.filter((_, i) => i !== index));
      }
      return;
    }
    if (options.length > 2) {
      void Haptics.selectionAsync();
      setFormError(null);
      setOptions(options.filter((_, i) => i !== index));
    }
  };

  const handleOptionChange = (index: number, val: string) => {
    if (contentLocked && index < lockedOptionCount) return;
    if (formError) setFormError(null);
    const next = [...options];
    next[index] = val;
    setOptions(next);
  };

  const handleSubmit = async () => {
    if (isSubmitting) return;
    if (editEnded) {
      setFormError(t.collab.pollEditEnded);
      return;
    }
    setFormError(null);
    const trimmedQuestion = question.trim();
    const validOptions = options.map((o) => o.trim()).filter((o) => o.length > 0);
    if (!contentLocked) {
      if (!trimmedQuestion) {
        setFormError(t.collab.pollValidationQuestion);
        return;
      }
    }
    if (
      validOptions.length < 2 ||
      validOptions.length > MAX_POLL_OPTIONS ||
      new Set(validOptions.map((o) => o.toLowerCase())).size !== validOptions.length
    ) {
      setFormError(t.collab.pollDistinctOptions);
      return;
    }

    const deadlineChanged = !editingPoll || deadline.getTime() !== initialDeadlineMs;
    if (deadlineChanged && deadline.getTime() <= Date.now()) {
      setFormError(t.collab.pollInvalidDeadline);
      return;
    }

    try {
      setIsSubmitting(true);
      if (editingPoll) {
        const input: UpdatePollInput = {};
        const prevOpts = editingPoll.poll.options.map((o) => o.optionText);
        if (!contentLocked) {
          if (trimmedQuestion !== editingPoll.poll.question) input.question = trimmedQuestion;
          if (isMultipleChoice !== Boolean(editingPoll.poll.isMultipleChoice)) {
            input.isMultipleChoice = isMultipleChoice;
          }
          if (
            validOptions.length !== prevOpts.length ||
            validOptions.some((o, i) => o !== prevOpts[i])
          ) {
            input.options = validOptions;
          }
        } else if (validOptions.length > prevOpts.length) {
          input.options = validOptions;
        }
        if (deadlineChanged) input.deadline = deadline.toISOString();
        if (Object.keys(input).length === 0) {
          onClose();
          return;
        }
        const updated = await updatePollApi(circleId, editingPoll.poll.id, input);
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        onPollUpdated?.(updated);
        onClose();
      } else {
        const created = await createPollApi(circleId, {
          question: trimmedQuestion,
          options: validOptions,
          deadline: deadline.toISOString(),
          isMultipleChoice,
          isAnonymous,
        });

        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        await onPollCreated?.(created);
        setQuestion('');
        setOptions(['', '']);
        setDeadline(new Date(getDefaultPollDeadlineIso()));
        setFormError(null);
        onClose();
      }
    } catch (err: any) {
      setFormError(err?.message || (editingPoll ? t.collab.pollUpdateError : t.collab.createPollError));
    } finally {
      setIsSubmitting(false);
    }
  };

  const sheetBody = (
    <>
      {/* Inline Validation / Server Error Banner */}
      {formError && (
        <View
          style={[
            styles.errorBanner,
            {
              backgroundColor: isDark ? 'rgba(185, 28, 28, 0.15)' : MOBILE_PALETTE.dangerBorder,
              borderColor: isDark ? 'rgba(185, 28, 28, 0.3)' : MOBILE_PALETTE.token_FCA5A5,
            },
          ]}
        >
          <AlertCircle size={15} color={colors.danger} />
          <Text style={[styles.errorBannerText, { color: colors.danger }]}>
            {formError}
          </Text>
        </View>
      )}

      {(editEnded || contentLocked) && (
        <Text style={[styles.lockedNotice, { color: colors.subtle }]}>
          {editEnded ? t.collab.pollEditEnded : t.collab.pollContentLocked}
        </Text>
      )}

      {/* Quick Template Chips */}
      {!editingPoll && (
        <View style={styles.templatesSection}>
          <Text style={[styles.sectionHeaderText, { color: colors.subtle }]}>
            {t.collab.pollQuickTemplates || getUiExt(locale).quickPollTemplates}
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.templatesRow}>
            {getPollQuickTemplates(locale, t.collab).map((tpl, i) => {
              const isSelected = selectedTemplateIndex === i;
              return (
                <TouchableOpacity
                  key={i}
                  activeOpacity={0.7}
                  onPress={() => handleApplyQuickTemplate(tpl, i)}
                  style={[
                    styles.templateChip,
                    {
                      backgroundColor: isSelected
                        ? isDark
                          ? 'rgba(16,185,129,0.2)'
                          : 'rgba(16,185,129,0.1)'
                        : isDark
                        ? colors.surface
                        : MOBILE_PALETTE.white,
                      borderColor: isSelected ? colors.primary : colors.hairline,
                      borderWidth: isSelected ? 1.5 : StyleSheet.hairlineWidth,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.templateChipText,
                      {
                        color: isSelected ? colors.primary : colors.text,
                        fontWeight: isSelected ? '700' : '600',
                      },
                    ]}
                  >
                    {tpl.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      )}

      {/* Group 1: Question (Apple Settings style matching MobileCreateEventModal) */}
      <View style={[styles.appleGroupCard, isDark && { backgroundColor: colors.surface }]}>
        <TextInput
          value={question}
          editable={!editEnded && !contentLocked}
          onChangeText={(val) => {
            if (formError) setFormError(null);
            setQuestion(val);
          }}
          placeholder={`${t.collab.pollTitle} *`}
          placeholderTextColor={MOBILE_PALETTE.textIosMuted}
          style={[
            styles.appleTitleInput,
            isDark && { color: colors.text },
            (editEnded || contentLocked) && { color: colors.subtle },
          ]}
        />
      </View>

      {/* Group 2: Options (Apple Settings grouped rows) */}
      <View style={[styles.appleGroupCard, isDark && { backgroundColor: colors.surface }]}>
        {options.map((opt, idx) => {
          const isLockedOption = editEnded || (contentLocked && idx < lockedOptionCount);
          const canRemoveOption = !editEnded && (contentLocked ? idx >= lockedOptionCount : options.length > 2);
          return (
            <React.Fragment key={idx}>
              {idx > 0 && <View style={[styles.hairlineDivider, isDark && { backgroundColor: colors.hairline }]} />}
              <View
                style={[
                  styles.appleOptionRow,
                  isLockedOption && {
                    backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.025)',
                  },
                ]}
              >
                <TextInput
                  value={opt}
                  editable={!isLockedOption}
                  autoFocus={contentLocked && idx >= lockedOptionCount && idx === options.length - 1}
                  onChangeText={(val) => handleOptionChange(idx, val)}
                  placeholder={t.collab.pollOptionPlaceholder.replace('{index}', String(idx + 1))}
                  placeholderTextColor={MOBILE_PALETTE.textIosMuted}
                  style={[
                    styles.appleOptionInput,
                    isDark && { color: colors.text },
                    isLockedOption && { color: colors.subtle },
                  ]}
                />
                {contentLocked && idx < lockedOptionCount && (
                  <View
                    style={styles.lockedOptionIcon}
                    accessibilityLabel={t.collab.pollOptionLocked}
                  >
                    <Lock size={14} color={colors.subtle} />
                  </View>
                )}
                {canRemoveOption && (
                  <TouchableOpacity
                    onPress={() => handleRemoveOption(idx)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    style={styles.removeOptionBtn}
                    accessibilityLabel={t.collab.removeOption}
                  >
                    <Trash2 size={16} color={colors.danger} />
                  </TouchableOpacity>
                )}
              </View>
            </React.Fragment>
          );
        })}

        {options.length < MAX_POLL_OPTIONS && !editEnded && (
          <>
            <View style={[styles.hairlineDivider, isDark && { backgroundColor: colors.hairline }]} />
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={handleAddOption}
              style={styles.appleAddRow}
            >
              <Plus size={16} color={colors.primary} />
              <Text style={[styles.appleAddRowText, { color: colors.primary }]}>
                {t.collab.addOption}
              </Text>
            </TouchableOpacity>
          </>
        )}
      </View>

      {/* Group 3: Settings & Deadline (Apple Settings grouped rows) */}
      <View style={[styles.appleGroupCard, isDark && { backgroundColor: colors.surface }]}>
        <View style={styles.appleRow}>
          <Text style={[styles.appleRowLabel, styles.flexLabel, isDark && { color: colors.text }]}>
            {t.collab.pollIsMultipleChoice || getUiExt(locale).allowMultipleChoices}
          </Text>
          <Switch
            value={isMultipleChoice}
            disabled={editEnded || contentLocked}
            onValueChange={(val) => {
              void Haptics.selectionAsync();
              setIsMultipleChoice(val);
            }}
            trackColor={{ false: colors.wash, true: colors.primary }}
            thumbColor={MOBILE_PALETTE.white}
          />
        </View>

        <View style={[styles.hairlineDivider, isDark && { backgroundColor: colors.hairline }]} />

        <View style={styles.appleRow}>
          <View style={styles.switchLabelWrap}>
            <View style={styles.anonymousTitleRow}>
              <Lock size={14} color={colors.primary} />
              <Text style={[styles.appleRowLabel, isDark && { color: colors.text }]}>
                {t.collab.pollIsAnonymous || getUiExt(locale).anonymousVoting}
              </Text>
            </View>
            <Text style={[styles.appleRowSub, { color: colors.subtle }]}>
              {editingPoll
                ? t.collab.pollPrivacyLocked
                : t.collab.pollAnonymousNotice || getUiExt(locale).voterIdentitiesAreKeptPrivate}
            </Text>
          </View>
          <Switch
            value={isAnonymous}
            disabled={Boolean(editingPoll)}
            onValueChange={(val) => {
              void Haptics.selectionAsync();
              setIsAnonymous(val);
            }}
            trackColor={{ false: colors.wash, true: colors.primary }}
            thumbColor={MOBILE_PALETTE.white}
          />
        </View>

        <View style={[styles.hairlineDivider, isDark && { backgroundColor: colors.hairline }]} />

        <View style={styles.appleDeadlineBlock}>
          <Text style={[styles.appleRowLabel, styles.deadlineLabel, isDark && { color: colors.text }]}>
            {t.collab.pollDeadline}
          </Text>
          <MobileDateTimePickerField
            value={deadline}
            onChange={setDeadline}
            colors={colors}
            locale={locale}
            placeholder={t.collab.pollDeadline}
          />
        </View>
      </View>
    </>
  );

  return (
    <MobileUtilitySheetModal
      visible={visible}
      title={editingPoll ? t.collab.pollEditTitle : t.collab.pollCreateModalTitle}
      submitLabel={editingPoll ? t.common.save : t.common.create}
      onClose={handleClose}
      onSubmit={handleSubmit}
      isSubmitting={isSubmitting}
      submitDisabled={editEnded}
      heightPreset="full"
      scrollable
    >
      {sheetBody}
    </MobileUtilitySheetModal>
  );
};

const styles = StyleSheet.create({
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  errorBannerText: {
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  lockedNotice: {
    fontSize: 12,
    marginBottom: 12,
    paddingHorizontal: 4,
  },
  templatesSection: {
    marginBottom: 14,
  },
  sectionHeaderText: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 8,
    paddingHorizontal: 4,
  },
  templatesRow: {
    gap: 8,
  },
  templateChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
  },
  templateChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  appleGroupCard: {
    backgroundColor: MOBILE_PALETTE.white,
    borderRadius: 12,
    marginBottom: 16,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  hairlineDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: MOBILE_PALETTE.borderIos,
    marginLeft: 16,
  },
  appleTitleInput: {
    fontSize: 16,
    color: MOBILE_PALETTE.black,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontWeight: '500',
  },
  appleOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 16,
    paddingRight: 12,
    minHeight: 48,
  },
  appleOptionInput: {
    flex: 1,
    fontSize: 15,
    color: MOBILE_PALETTE.black,
    paddingVertical: 12,
  },
  removeOptionBtn: {
    padding: 8,
  },
  lockedOptionIcon: {
    padding: 8,
    opacity: 0.75,
  },
  appleAddRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  appleAddRowText: {
    fontSize: 15,
    fontWeight: '600',
  },
  appleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    minHeight: 48,
  },
  appleRowLabel: {
    fontSize: 15,
    fontWeight: '500',
    color: MOBILE_PALETTE.black,
  },
  flexLabel: {
    flex: 1,
    paddingRight: 12,
  },
  switchLabelWrap: {
    flex: 1,
    paddingRight: 12,
  },
  anonymousTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  appleRowSub: {
    fontSize: 11,
    marginTop: 2,
    lineHeight: 15,
  },
  appleDeadlineBlock: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  deadlineLabel: {
    marginBottom: 8,
  },
});
