'use client';

import React, { useEffect, useCallback } from 'react';
import { ChevronRight, X } from 'lucide-react';
import { useLanguageStore } from '@/stores/language.store';
import { useCircleStore } from '@/stores/circle.store';

export const AddCircleModal: React.FC = () => {
  const t = useLanguageStore((s) => s.t);
  const isAddCircleModalOpen = useCircleStore((s) => s.isAddCircleModalOpen);
  const setAddCircleModalOpen = useCircleStore((s) => s.setAddCircleModalOpen);
  const setCreateModalOpen = useCircleStore((s) => s.setCreateModalOpen);
  const setJoinModalOpen = useCircleStore((s) => s.setJoinModalOpen);

  const handleClose = useCallback(() => {
    setAddCircleModalOpen(false);
  }, [setAddCircleModalOpen]);

  const handleSelectCreate = useCallback(() => {
    setAddCircleModalOpen(false);
    setCreateModalOpen(true);
  }, [setAddCircleModalOpen, setCreateModalOpen]);

  const handleSelectJoin = useCallback(() => {
    setAddCircleModalOpen(false);
    setJoinModalOpen(true);
  }, [setAddCircleModalOpen, setJoinModalOpen]);

  useEffect(() => {
    if (!isAddCircleModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isAddCircleModalOpen, handleClose]);

  if (!isAddCircleModalOpen) return null;

  return (
    <div role="button" tabIndex={0} onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.currentTarget.click(); } }}
      onClick={(e) => e.target === e.currentTarget && handleClose()}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-fade-in"
    >
      <div
        className="w-full max-w-md rounded-3xl glass-sheet p-6 sm:p-7 shadow-2xl transition-all animate-scale-in"
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-circle-modal-title"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 mb-6">
          <div>
            <h2
              id="add-circle-modal-title"
              className="text-lg font-bold text-circle-charcoal dark:text-circle-dark-text"
            >
              {t.circle.addCircleTitle}
            </h2>
            <p className="text-xs text-circle-slate dark:text-circle-dark-muted mt-0.5">
              {t.circle.addCircleSubtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label={t.common.close}
            title={t.common.close}
            className="rounded-full p-1.5 text-circle-slate dark:text-circle-dark-muted hover:bg-circle-canvas dark:hover:bg-circle-dark-canvas hover:text-circle-charcoal dark:hover:text-circle-dark-text transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Choice Options */}
        <div className="space-y-3">
          {/* Option 1: Create New Circle */}
          <button
            type="button"
            onClick={handleSelectCreate}
            className="group flex w-full items-center justify-between gap-4 p-4 rounded-2xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/70 dark:bg-circle-dark-canvas/70 hover:bg-circle-wash/60 dark:hover:bg-circle-dark-wash/50 hover:border-circle-sage/50 dark:hover:border-circle-primary/50 text-left transition-all active:scale-98 shadow-xs hover:shadow-md cursor-pointer"
          >
            <div className="min-w-0 flex-1">
              <h4 className="text-sm font-bold text-circle-charcoal dark:text-circle-dark-text group-hover:text-circle-sage dark:group-hover:text-circle-primary transition-colors">
                {t.nav.createCircle}
              </h4>
              <p className="text-xs text-circle-slate dark:text-circle-dark-muted mt-0.5 truncate">
                {t.circle.createCircleDesc}
              </p>
            </div>
            <ChevronRight className="h-4 w-4 text-circle-slate/60 dark:text-circle-dark-muted/60 group-hover:text-circle-sage dark:group-hover:text-circle-primary group-hover:translate-x-0.5 transition-all shrink-0" />
          </button>

          {/* Option 2: Join Circle with Code */}
          <button
            type="button"
            onClick={handleSelectJoin}
            className="group flex w-full items-center justify-between gap-4 p-4 rounded-2xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/70 dark:bg-circle-dark-canvas/70 hover:bg-circle-wash/60 dark:hover:bg-circle-dark-wash/50 hover:border-circle-sage/50 dark:hover:border-circle-primary/50 text-left transition-all active:scale-98 shadow-xs hover:shadow-md cursor-pointer"
          >
            <div className="min-w-0 flex-1">
              <h4 className="text-sm font-bold text-circle-charcoal dark:text-circle-dark-text group-hover:text-circle-sage dark:group-hover:text-circle-primary transition-colors">
                {t.home.joinWithCodeBtn}
              </h4>
              <p className="text-xs text-circle-slate dark:text-circle-dark-muted mt-0.5 truncate">
                {t.circle.joinCircleDesc}
              </p>
            </div>
            <ChevronRight className="h-4 w-4 text-circle-slate/60 dark:text-circle-dark-muted/60 group-hover:text-circle-sage dark:group-hover:text-circle-primary group-hover:translate-x-0.5 transition-all shrink-0" />
          </button>
        </div>
      </div>
    </div>
  );
};
