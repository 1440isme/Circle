import React from 'react';
import { RecurrenceFrequency } from '@circle/shared';
import { MobileCenterPopupModal } from '../ui/MobileCenterPopupModal';

export interface MobileRepeatOption {
  label: string;
  value: string;
}

export interface MobileRepeatPickerPopupProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  closeLabel?: string;
  options: MobileRepeatOption[];
  isCustom: boolean;
  frequency: RecurrenceFrequency;
  onSelectCustom: () => void;
  onSelectFrequency: (freq: RecurrenceFrequency) => void;
  inModal?: boolean;
}

/**
 * Shared recurrence repeat-option picker popup used in Calendar Form and Chat Create Event Modal.
 */
export const MobileRepeatPickerPopup: React.FC<MobileRepeatPickerPopupProps> = ({
  visible,
  onClose,
  title,
  closeLabel,
  options,
  isCustom,
  frequency,
  onSelectCustom,
  onSelectFrequency,
  inModal = false,
}) => {
  return (
    <MobileCenterPopupModal
      visible={visible}
      inModal={inModal}
      onClose={onClose}
      title={title}
      closeLabel={closeLabel}
      selectItems={options.map((item) => ({
        id: item.value,
        label: item.label,
        selected:
          item.value === 'custom'
            ? isCustom
            : !isCustom && frequency === item.value,
        onPress: () => {
          onClose();
          if (item.value === 'custom') {
            onSelectCustom();
            return;
          }
          onSelectFrequency(item.value as RecurrenceFrequency);
        },
      }))}
    />
  );
};
