'use client';

import React from 'react';
import { X, Trophy, Compass, Check, Trash2, AlertTriangle } from 'lucide-react';
import { getUiExt } from '@circle/shared';
import { useLanguageStore } from '../../stores/language.store';

export interface LiveWheelWinnerItem {
  wheelId: string;
  wheelTitle: string;
  result: string;
  resultIndex?: number;
}

export interface LiveWheelWinnerModalProps {
  results: LiveWheelWinnerItem[] | null;
  canEdit: boolean;
  onDismiss: () => void;
  onRemoveResult: (wheelId: string, result: string, resultIndex?: number) => void;
  onRemoveAllResults: () => void;
}

export const LiveWheelWinnerModal: React.FC<LiveWheelWinnerModalProps> = ({
  results,
  canEdit,
  onDismiss,
  onRemoveResult,
  onRemoveAllResults,
}) => {
  const t = useLanguageStore((s) => s.t);
  if (!results || results.length === 0) return null;

  return (
    <div
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          e.currentTarget.click();
        }
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn"
      onClick={onDismiss}
    >
      <div
        className="relative w-full max-w-md overflow-hidden rounded-3xl border border-circle-hairline dark:border-circle-dark-hairline bg-white dark:bg-circle-dark-surface text-circle-charcoal dark:text-circle-dark-text shadow-2xl animate-scaleUp flex flex-col"
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative pt-7 pb-4 px-6 flex flex-col items-center text-center border-b border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/50 dark:bg-circle-dark-canvas/50">
          <button
            type="button"
            onClick={onDismiss}
            className="absolute top-4 right-4 p-1.5 rounded-full text-circle-slate dark:text-circle-dark-muted hover:text-circle-charcoal dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
            title={t.luckyWheel.close}
          >
            <X className="w-4 h-4" />
          </button>

          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-circle-primary/15 text-circle-sage dark:text-circle-primary">
            <Trophy className="w-6 h-6" />
          </div>

          <h3 className="text-lg sm:text-xl font-bold text-circle-charcoal dark:text-white tracking-tight">
            {t.luckyWheel.winnerTitle}
          </h3>
        </div>

        {results.length === 1 && (
          <div className="p-6 flex flex-col items-center">
            <div className="w-full rounded-2xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/70 dark:bg-circle-dark-canvas/70 p-5 flex flex-col items-center justify-center text-center">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-circle-primary/15 text-circle-sage dark:text-circle-primary text-xs font-semibold mb-2.5">
                <Compass className="w-3.5 h-3.5" />
                <span className="truncate max-w-[220px]">{results[0]!.wheelTitle}</span>
              </div>

              <span className="text-2xl sm:text-3xl font-bold text-circle-charcoal dark:text-white tracking-tight select-all leading-tight my-1">
                {results[0]!.result}
              </span>

              <p className="text-xs text-circle-slate dark:text-circle-dark-muted font-medium mt-2">
                {t.luckyWheel.luckyChoiceBadge}
              </p>
            </div>

            <div className="w-full flex flex-col gap-2 mt-5">
              <button
                type="button"
                onClick={onDismiss}
                className="w-full h-11 px-6 rounded-full bg-circle-primary hover:bg-circle-sage text-circle-charcoal hover:text-circle-charcoal font-semibold text-sm shadow-sm transition-all active:scale-[0.98] flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <Check className="w-4 h-4 shrink-0" />
                <span>{t.luckyWheel.close}</span>
              </button>

              {canEdit && (
                <button
                  type="button"
                  onClick={() =>
                    onRemoveResult(
                      results[0]!.wheelId,
                      results[0]!.result,
                      results[0]!.resultIndex,
                    )
                  }
                  className="w-full h-10 px-4 rounded-full text-xs font-semibold text-circle-danger dark:text-circle-dark-danger hover:bg-circle-danger/10 dark:hover:bg-circle-dark-danger/15 transition-all flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer active:scale-95"
                >
                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{t.luckyWheel.removeResult}</span>
                </button>
              )}
            </div>
          </div>
        )}

        {results.length > 1 && (
          <div className="p-6 flex flex-col">
            <div className="flex flex-col gap-2.5 max-h-[50vh] overflow-y-auto pr-1">
              {results.map((item) => (
                <div
                  key={item.wheelId}
                  className="flex items-center justify-between p-3.5 rounded-2xl bg-circle-canvas/70 dark:bg-circle-dark-canvas/70 border border-circle-hairline dark:border-circle-dark-hairline transition-all"
                >
                  <div className="flex flex-col min-w-0 pr-3">
                    <span className="text-[11px] font-semibold text-circle-sage dark:text-circle-primary uppercase tracking-wider truncate mb-0.5">
                      {item.wheelTitle}
                    </span>
                    <span className="text-base sm:text-lg font-bold text-circle-charcoal dark:text-white truncate">
                      {item.result}
                    </span>
                  </div>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => onRemoveResult(item.wheelId, item.result, item.resultIndex)}
                      className="p-2 rounded-xl text-circle-slate dark:text-circle-dark-muted hover:text-circle-danger dark:hover:text-circle-dark-danger hover:bg-circle-danger/10 dark:hover:bg-circle-dark-danger/15 border border-transparent hover:border-circle-danger/30 dark:hover:border-circle-dark-danger/35 transition-all shrink-0 active:scale-95 cursor-pointer"
                      title={t.luckyWheel.removeResult}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="flex flex-col gap-2 mt-5">
              <button
                type="button"
                onClick={onDismiss}
                className="w-full py-3 px-6 rounded-2xl bg-circle-primary hover:bg-circle-sage text-circle-charcoal font-bold text-sm shadow-sm transition-all active:scale-[0.98] flex items-center justify-center gap-2 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>{t.luckyWheel.close}</span>
              </button>
              {canEdit && (
                <button
                  type="button"
                  onClick={onRemoveAllResults}
                  className="w-full py-2 px-4 rounded-xl text-xs font-semibold text-circle-danger dark:text-circle-dark-danger hover:bg-circle-danger/10 dark:hover:bg-circle-dark-danger/15 transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{t.luckyWheel.removeAllResults}</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export interface LiveWheelLeaveModalProps {
  isOpen: boolean;
  isHost: boolean;
  isClosing: boolean;
  isLeaving: boolean;
  onClose: () => void;
  onCloseStage: () => void | Promise<void>;
  onTransferHostAndLeave: () => void | Promise<void>;
  onConfirmLeaveAsSpectator: () => void | Promise<void>;
}

export const LiveWheelLeaveModal: React.FC<LiveWheelLeaveModalProps> = ({
  isOpen,
  isHost,
  isClosing,
  isLeaving,
  onClose,
  onCloseStage,
  onTransferHostAndLeave,
  onConfirmLeaveAsSpectator,
}) => {
  const locale = useLanguageStore((s) => s.locale);
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={getUiExt(locale).leaveStage}
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn"
      onClick={onClose}
    >
      <div
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            e.currentTarget.click();
          }
        }}
        className="w-full max-w-md rounded-3xl bg-white dark:bg-circle-dark-surface border border-circle-hairline dark:border-white/10 shadow-2xl p-6 flex flex-col gap-5 animate-scaleUp"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-circle-warning/15 text-circle-warning dark:text-circle-dark-warning flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-base font-bold text-circle-charcoal dark:text-circle-dark-text">
              {getUiExt(locale).leaveStage}
            </h3>
          </div>
        </div>

        <p className="text-xs sm:text-sm text-circle-charcoal dark:text-circle-dark-text/90 leading-relaxed">
          {isHost ? getUiExt(locale).doYouWantToClose : getUiExt(locale).areYouSureYouWant6}
        </p>

        {isHost ? (
          <div className="flex flex-col gap-2 pt-2">
            <button
              type="button"
              onClick={onCloseStage}
              disabled={isClosing}
              className="w-full h-11 px-4 rounded-xl bg-circle-danger hover:bg-circle-danger text-white font-bold text-xs sm:text-sm shadow-sm transition-all active:scale-[0.98] cursor-pointer disabled:opacity-50 flex items-center justify-center whitespace-nowrap"
            >
              {getUiExt(locale).closeStage}
            </button>
            <button
              type="button"
              onClick={onTransferHostAndLeave}
              disabled={isLeaving}
              className="w-full h-11 px-4 rounded-xl bg-circle-primary hover:bg-circle-sage text-circle-charcoal font-bold text-xs sm:text-sm shadow-sm transition-all active:scale-[0.98] cursor-pointer disabled:opacity-50 flex items-center justify-center whitespace-nowrap"
            >
              {getUiExt(locale).keepOpenTransfer}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-full h-11 px-4 rounded-xl border border-circle-hairline dark:border-white/10 hover:bg-circle-wash dark:hover:bg-circle-dark-wash text-circle-charcoal dark:text-circle-dark-text font-bold text-xs sm:text-sm transition-all active:scale-[0.98] cursor-pointer flex items-center justify-center whitespace-nowrap"
            >
              {getUiExt(locale).cancel}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="w-full h-11 px-4 rounded-xl border border-circle-hairline dark:border-white/10 hover:bg-circle-wash dark:hover:bg-circle-dark-wash text-circle-charcoal dark:text-circle-dark-text font-bold text-xs sm:text-sm transition-all active:scale-[0.98] cursor-pointer flex items-center justify-center whitespace-nowrap"
            >
              {getUiExt(locale).cancel}
            </button>
            <button
              type="button"
              onClick={onConfirmLeaveAsSpectator}
              disabled={isLeaving}
              className="w-full h-11 px-4 rounded-xl bg-circle-danger hover:bg-circle-danger text-white font-bold text-xs sm:text-sm shadow-sm transition-all active:scale-[0.98] cursor-pointer disabled:opacity-50 flex items-center justify-center whitespace-nowrap"
            >
              {getUiExt(locale).leave}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
