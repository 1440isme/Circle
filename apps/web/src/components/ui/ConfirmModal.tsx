'use client';

import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, AlertTriangle, Info, Trash2 } from 'lucide-react';
import { useLanguageStore } from '../../stores/language.store';
import { Button } from './Button';
import { IconButton } from './IconButton';

export interface ConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'warning' | 'primary';
  icon?: React.ReactNode;
  isLoading?: boolean;
  confirmDisabled?: boolean;
  children?: React.ReactNode;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel,
  cancelLabel,
  variant = 'danger',
  icon,
  isLoading = false,
  confirmDisabled = false,
  children,
}) => {
  const t = useLanguageStore((s) => s.t);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isLoading) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isLoading, onClose]);

  if (!isOpen || typeof document === 'undefined') return null;

  const renderIcon = () => {
    if (icon) return icon;
    if (variant === 'danger') {
      return (
        <div className="w-10 h-10 rounded-2xl bg-circle-danger/10 flex items-center justify-center text-circle-danger dark:text-circle-dark-danger shrink-0">
          <Trash2 className="w-5 h-5" />
        </div>
      );
    }
    if (variant === 'warning') {
      return (
        <div className="w-10 h-10 rounded-2xl bg-circle-warning/10 flex items-center justify-center text-circle-warning dark:text-circle-dark-warning shrink-0">
          <AlertTriangle className="w-5 h-5" />
        </div>
      );
    }
    return (
      <div className="w-10 h-10 rounded-2xl bg-circle-primary/10 flex items-center justify-center text-circle-primary shrink-0">
        <Info className="w-5 h-5" />
      </div>
    );
  };

  const handleConfirmClick = async () => {
    if (isLoading || confirmDisabled) return;
    await onConfirm();
  };

  return createPortal(
    <div
      onClick={(e) => e.target === e.currentTarget && !isLoading && onClose()}
      className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn"
      style={{ zIndex: 2147483647 }}
      role="dialog"
      aria-modal="true"
    >
      <div className="relative w-full max-w-sm rounded-3xl glass-sheet text-circle-charcoal dark:text-white shadow-2xl p-6 border border-circle-hairline dark:border-white/10 animate-scaleUp">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            {renderIcon()}
            <div>
              <h3 className="text-base font-bold text-circle-charcoal dark:text-white leading-tight">
                {title}
              </h3>
            </div>
          </div>
          <IconButton
            size="sm"
            onClick={onClose}
            disabled={isLoading}
            aria-label={t.common.close}
            icon={<X aria-hidden="true" className="w-4 h-4" />}
          />
        </div>

        {description && (
          <p className="text-xs text-circle-slate dark:text-circle-dark-muted mb-6 leading-relaxed">
            {description}
          </p>
        )}

        {children}

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            disabled={isLoading}
          >
            {cancelLabel || t.common.cancel}
          </Button>
          <Button
            variant={variant}
            size="sm"
            onClick={handleConfirmClick}
            disabled={confirmDisabled}
            loading={isLoading}
          >
            {confirmLabel || t.common.confirm}
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
};
