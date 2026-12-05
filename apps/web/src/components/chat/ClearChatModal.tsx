'use client';

import React from 'react';
import { ClearChatMode } from '@circle/types';
import { useLanguageStore } from '../../stores/language.store';
import { ConfirmModal } from '../ui/ConfirmModal';

interface ClearChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (mode: ClearChatMode) => Promise<void>;
  isLoading?: boolean;
}

export const ClearChatModal: React.FC<ClearChatModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  isLoading = false,
}) => {
  const t = useLanguageStore((s) => s.t);

  return (
    <ConfirmModal
      isOpen={isOpen}
      onClose={onClose}
      onConfirm={async () => {
        await onConfirm('FOR_ME');
      }}
      title={t.chat.clearChatModalTitle}
      description={t.chat.clearChatForMeDesc}
      confirmLabel={t.chat.clearChatAction}
      cancelLabel={t.chat.cancelBtn}
      variant="danger"
      isLoading={isLoading}
    />
  );
};
