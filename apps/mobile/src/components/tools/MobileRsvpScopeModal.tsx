import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import * as Haptics from 'expo-haptics';
import { CalendarDays, Repeat, Layers } from 'lucide-react-native';
import { CalendarEventEntity, EventRsvpStatus } from '@circle/types';
import {
  formatDateKey,
  parseEventRecurrence,
  RecurrenceConfig,
  serializeRecurrence,
} from '@circle/shared';
import { Text } from '../ui/UserTypography';
import { MobileUtilitySheetModal } from '../common/MobileUtilitySheetModal';
import { useThemeStore } from '../../stores/theme.store';
import { useLanguageStore } from '../../stores/language.store';
import {
  respondCalendarEventRsvpApi,
  updateCalendarEventApi,
} from '../../services/circle-tools.service';

export type RsvpRecurrenceScope = 'this' | 'future' | 'all';

export function isRecurringCalendarEvent(description?: string | null): boolean {
  const { recurrenceConfig } = parseEventRecurrence(description);
  return Boolean(recurrenceConfig && recurrenceConfig.frequency !== 'none');
}

export async function executeScopedEventRsvp(params: {
  circleId: string;
  event: Pick<CalendarEventEntity, 'id' | 'description' | 'startTime'>;
  status: EventRsvpStatus;
  scope: RsvpRecurrenceScope;
  occDate?: Date;
}): Promise<void> {
  const { circleId, event, status, scope, occDate } = params;
  const { recurrenceConfig, cleanDesc } = parseEventRecurrence(event.description);
  const isRecurring = Boolean(recurrenceConfig && recurrenceConfig.frequency !== 'none');

  if (isRecurring && recurrenceConfig && scope === 'this') {
    const targetDate = occDate ?? new Date(event.startTime);
    const occKey = formatDateKey(targetDate);
    const exceptions = { ...(recurrenceConfig.exceptions || {}) };
    exceptions[occKey] = {
      ...(exceptions[occKey] || { originalDate: occKey }),
    };
    const updatedParentRecurrence: RecurrenceConfig = {
      ...recurrenceConfig,
      exceptions,
    };
    const updatedParentDesc = serializeRecurrence(updatedParentRecurrence, cleanDesc);
    await updateCalendarEventApi(circleId, event.id, { description: updatedParentDesc });
  }

  await respondCalendarEventRsvpApi(circleId, event.id, { status });
}

interface MobileRsvpScopeModalProps {
  visible: boolean;
  onClose: () => void;
  onSelectScope: (scope: RsvpRecurrenceScope) => void;
}

export const MobileRsvpScopeModal: React.FC<MobileRsvpScopeModalProps> = ({
  visible,
  onClose,
  onSelectScope,
}) => {
  const { colors } = useThemeStore();
  const { t } = useLanguageStore();

  const handleSelect = (scope: RsvpRecurrenceScope) => {
    void Haptics.selectionAsync();
    onSelectScope(scope);
  };

  return (
    <MobileUtilitySheetModal
      visible={visible}
      onClose={onClose}
      heightPreset="auto"
      hideNavBar
      scrollable={false}
    >
      <View style={styles.container}>
        <View style={[styles.header, { borderBottomColor: colors.hairline }]}>
          <Text style={[styles.title, { color: colors.text }]}>
            {t.collab.rsvpScopeTitle}
          </Text>
          <TouchableOpacity
            onPress={onClose}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Text style={[styles.closeText, { color: colors.primary }]}>
              {t.common.close}
            </Text>
          </TouchableOpacity>
        </View>

        <Text style={[styles.subtitle, { color: colors.subtle }]}>
          {t.collab.rsvpScopeSubtitle}
        </Text>

        <View style={styles.optionsList}>
          <TouchableOpacity
            style={[
              styles.optionRow,
              { backgroundColor: colors.canvas, borderColor: colors.hairline },
            ]}
            activeOpacity={0.75}
            onPress={() => handleSelect('this')}
          >
            <View style={[styles.iconBadge, { backgroundColor: colors.wash }]}>
              <CalendarDays size={18} color={colors.primary} />
            </View>
            <View style={styles.optionTextWrap}>
              <Text style={[styles.optionTitle, { color: colors.text }]}>
                {t.collab.rsvpScopeThis}
              </Text>
              <Text style={[styles.optionDesc, { color: colors.subtle }]}>
                {t.collab.rsvpScopeThisDesc}
              </Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.optionRow,
              { backgroundColor: colors.canvas, borderColor: colors.hairline },
            ]}
            activeOpacity={0.75}
            onPress={() => handleSelect('future')}
          >
            <View style={[styles.iconBadge, { backgroundColor: colors.wash }]}>
              <Repeat size={18} color={colors.primary} />
            </View>
            <View style={styles.optionTextWrap}>
              <Text style={[styles.optionTitle, { color: colors.text }]}>
                {t.collab.rsvpScopeFuture}
              </Text>
              <Text style={[styles.optionDesc, { color: colors.subtle }]}>
                {t.collab.rsvpScopeFutureDesc}
              </Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.optionRow,
              { backgroundColor: colors.canvas, borderColor: colors.hairline },
            ]}
            activeOpacity={0.75}
            onPress={() => handleSelect('all')}
          >
            <View style={[styles.iconBadge, { backgroundColor: colors.wash }]}>
              <Layers size={18} color={colors.primary} />
            </View>
            <View style={styles.optionTextWrap}>
              <Text style={[styles.optionTitle, { color: colors.text }]}>
                {t.collab.rsvpScopeAll}
              </Text>
              <Text style={[styles.optionDesc, { color: colors.subtle }]}>
                {t.collab.rsvpScopeAllDesc}
              </Text>
            </View>
          </TouchableOpacity>
        </View>
      </View>
    </MobileUtilitySheetModal>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingBottom: 20,
    paddingTop: 4,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
  },
  closeText: {
    fontSize: 15,
    fontWeight: '600',
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 19,
    marginTop: 12,
    marginBottom: 14,
  },
  optionsList: {
    gap: 10,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  iconBadge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionTextWrap: {
    flex: 1,
    gap: 2,
  },
  optionTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  optionDesc: {
    fontSize: 12,
    lineHeight: 16,
  },
});
