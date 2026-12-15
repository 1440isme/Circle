import React from 'react';
import { MobileCenterPopupModal } from '../ui/MobileCenterPopupModal';

export interface MobileReminderOption<T extends string | number = string | number> {
  label: string;
  value: T;
}

export interface MobileReminderPickerPopupProps<T extends string | number = string | number> {
  visible: boolean;
  onClose: () => void;
  title: string;
  closeLabel?: string;
  options: MobileReminderOption<T>[];
  selectedValue: T;
  onSelect: (value: T) => void;
  inModal?: boolean;
}

/**
 * Shared reminder time picker popup used in Calendar Detail, Calendar Form, and Chat Create Event Modal.
 */
export function MobileReminderPickerPopup<T extends string | number>({
  visible,
  onClose,
  title,
  closeLabel,
  options,
  selectedValue,
  onSelect,
  inModal = false,
}: MobileReminderPickerPopupProps<T>) {
  return (
    <MobileCenterPopupModal
      visible={visible}
      inModal={inModal}
      onClose={onClose}
      title={title}
      closeLabel={closeLabel}
      selectItems={options.map((item) => ({
        id: String(item.value),
        label: item.label,
        selected: selectedValue === item.value,
        onPress: () => onSelect(item.value),
      }))}
    />
  );
}
