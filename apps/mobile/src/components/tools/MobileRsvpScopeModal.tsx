import React from 'react';
import { CalendarDays, Repeat, Layers } from 'lucide-react-native';
import { CalendarEventEntity, EventRsvpStatus } from '@circle/types';
import {
  formatDateKey,
  parseEventRecurrence,
  RecurrenceConfig,
  serializeRecurrence,
} from '@circle/shared';
import { useThemeStore } from '../../stores/theme.store';
import { useLanguageStore } from '../../stores/language.store';
import {
  respondCalendarEventRsvpApi,
  updateCalendarEventApi,
} from '../../services/circle-tools.service';
import { MobileCenterPopupModal } from '../ui/MobileCenterPopupModal';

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

  const occKey = formatDateKey(occDate ?? new Date(event.startTime));
  await respondCalendarEventRsvpApi(circleId, event.id, { status, occurrenceDate: occKey });
}

interface MobileRsvpScopeModalProps {
  visible: boolean;
  onClose: () => void;
  onSelectScope: (scope: RsvpRecurrenceScope) => void;
  inModal?: boolean;
}

export const MobileRsvpScopeModal: React.FC<MobileRsvpScopeModalProps> = ({
  visible,
  onClose,
  onSelectScope,
  inModal = false,
}) => {
  const { colors } = useThemeStore();
  const { t } = useLanguageStore();

  return (
    <MobileCenterPopupModal
      visible={visible}
      onClose={onClose}
      inModal={inModal}
      title={t.collab.rsvpScopeTitle}
      subtitle={t.collab.rsvpScopeSubtitle}
      options={[
        {
          id: 'this',
          title: t.collab.rsvpScopeThis,
          description: t.collab.rsvpScopeThisDesc,
          icon: <CalendarDays size={18} color={colors.primary} />,
          onPress: () => onSelectScope('this'),
        },
        {
          id: 'future',
          title: t.collab.rsvpScopeFuture,
          description: t.collab.rsvpScopeFutureDesc,
          icon: <Repeat size={18} color={colors.primary} />,
          onPress: () => onSelectScope('future'),
        },
        {
          id: 'all',
          title: t.collab.rsvpScopeAll,
          description: t.collab.rsvpScopeAllDesc,
          icon: <Layers size={18} color={colors.primary} />,
          onPress: () => onSelectScope('all'),
        },
      ]}
    />
  );
};
