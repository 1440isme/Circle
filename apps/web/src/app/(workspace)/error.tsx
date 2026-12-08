'use client';

import React, { useEffect } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { useLanguageStore } from '@/stores/language.store';

export default function WorkspaceError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useLanguageStore((s) => s.t);

  useEffect(() => {
    console.error('Workspace route error:', error);
  }, [error]);

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-6 text-center bg-white dark:bg-circle-dark-surface">
      <div className="max-w-sm w-full rounded-2xl border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas/60 dark:bg-circle-dark-canvas/60 p-6 space-y-4">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-circle-coral/10 text-circle-coral">
          <AlertCircle className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <h2 className="text-sm font-bold text-circle-charcoal dark:text-circle-dark-text">
            {t.common.error}
          </h2>
          <p className="text-xs text-circle-slate dark:text-circle-dark-muted">
            {error?.message || t.common.unknownError}
          </p>
        </div>
        <button
          type="button"
          onClick={reset}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-circle-charcoal dark:bg-circle-primary px-4 py-2 text-xs font-semibold text-circle-charcoal dark:text-circle-charcoal hover:opacity-90 transition-opacity"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>{t.common.retry}</span>
        </button>
      </div>
    </div>
  );
}
