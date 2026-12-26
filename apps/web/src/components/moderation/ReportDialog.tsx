'use client';

import NextImage from 'next/image';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ModerationReason, ReportEvidence, ReportPreview, ReportTarget } from '@circle/types';
import { apiRequest } from '../../lib/api';
import { useAuthStore } from '../../stores/auth.store';
import { useLanguageStore } from '../../stores/language.store';
import { ConfirmModal } from '../ui/ConfirmModal';

const reasons: ModerationReason[] = ['HARASSMENT', 'THREAT', 'SPAM', 'PRIVACY', 'OTHER'];

export function EvidenceText({ evidence }: { evidence: ReportEvidence }) {
  const t = useLanguageStore((state) => state.t.moderation);
  const url = evidence.mediaUrl;
  const safeUrl = url && (/^https?:\/\//i.test(url) || /^\/(?![\/\\])/.test(url)) ? url : null;
  const cleanUrl = safeUrl?.split('#')[0]?.split('?')[0] ?? '';
  const isVideo = Boolean(safeUrl && (/\.(mp4|webm|mov|m4v)$/i.test(cleanUrl) || /\.(mp4|webm|mov|m4v)$/i.test(evidence.fileName ?? '')));
  const isImage = Boolean(safeUrl && !isVideo && (/\.(jpe?g|png|webp|gif|svg|avif|heic|heif)$/i.test(cleanUrl) || /\.(jpe?g|png|webp|gif|svg|avif|heic|heif)$/i.test(evidence.fileName ?? '')));

  return (
    <div className="space-y-2 text-sm">
      {evidence.content && <p className="whitespace-pre-wrap break-words">{evidence.content}</p>}
      {safeUrl && isImage && (
        <a href={safeUrl} target="_blank" rel="noreferrer" className="block w-fit">
          <NextImage unoptimized width={960} height={960}
            src={safeUrl}
            alt={evidence.fileName || t.attachment}
            loading="lazy"
            decoding="async"
            className="h-auto max-h-56 w-auto rounded-xl border border-circle-hairline dark:border-circle-dark-hairline object-cover"
          />
        </a>
      )}
      {safeUrl && isVideo && (
        <video
          src={safeUrl}
          controls
          preload="metadata"
          playsInline
          className="max-h-60 w-auto max-w-full rounded-xl border border-circle-hairline dark:border-circle-dark-hairline bg-black"
        />
      )}
      {safeUrl && (
        <a
          className="inline-flex items-center gap-1 text-xs font-medium text-circle-sage dark:text-circle-primary underline break-all"
          href={safeUrl}
          target="_blank"
          rel="noreferrer"
        >
          {evidence.fileName || t.attachment}
        </a>
      )}
      {!evidence.content && !safeUrl && (
        <span className="text-circle-slate dark:text-circle-dark-muted">{t.attachment}</span>
      )}
    </div>
  );
}

export function ReportDialog({ target, onClose, onReported }: { target: ReportTarget; onClose: () => void; onReported?: () => void }) {
  const t = useLanguageStore((state) => state.t);
  const labels = t.moderation;
  const client = useQueryClient();
  const userId = useAuthStore((state) => state.user?.id);
  const [reason, setReason] = useState<ModerationReason>('HARASSMENT');
  const [note, setNote] = useState('');
  const [context, setContext] = useState<string[]>([]);
  const preview = useQuery({
    queryKey: ['report-preview', userId, target],
    enabled: Boolean(userId),
    queryFn: async () => (await apiRequest<ReportPreview>(`/reports/preview?${new URLSearchParams({ ...target })}`)).data,
    staleTime: 0,
  });
  const action = useMutation({
    mutationFn: () => apiRequest('/reports', { method: 'POST', body: JSON.stringify({ ...target, reason, note, context, fingerprint: preview.data?.fingerprint }) }),
    onError: () => { void preview.refetch(); setContext([]); },
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['my-reports'] });
      onReported?.();
    },
  });
  return createPortal(
    <div role="button" tabIndex={0} onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.currentTarget.click(); } }} className="relative z-[80]" onClick={(event) => event.stopPropagation()}><ConfirmModal isOpen onClose={onClose} title={labels.report} variant="primary"
      confirmLabel={action.isSuccess ? t.common.close : labels.send}
      isLoading={action.isPending} confirmDisabled={!preview.data && !action.isSuccess}
      onConfirm={() => { if (action.isSuccess) onClose(); else action.mutate(); }}>
      {action.isSuccess ? <p role="status">{labels.sent}</p> : preview.isError ? (
        <button type="button" onClick={() => preview.refetch()}>{labels.error}</button>
      ) : preview.data ? (
        <div className="max-h-[52vh] space-y-4 overflow-y-auto text-sm">
          <p>{labels.intro}</p>
          <div className="rounded-xl bg-circle-wash p-3 dark:bg-circle-dark-wash"><EvidenceText evidence={preview.data.snapshot} /></div>
          {preview.data.nearby.length > 0 && <fieldset className="space-y-2"><legend>{labels.context}</legend>{preview.data.nearby.map((item) => (
            <label key={item.id} className="flex items-start gap-2">
              <input type="checkbox" checked={context.includes(item.id)} onChange={(event) => setContext(event.target.checked ? [...context, item.id] : context.filter((id) => id !== item.id))} />
              <EvidenceText evidence={item} />
            </label>
          ))}</fieldset>}
          <label className="grid gap-2 font-medium">{labels.reason}<select className="min-h-11 rounded-xl border border-circle-hairline bg-circle-canvas px-3 py-2 text-sm font-normal outline-none focus-visible:ring-2 focus-visible:ring-circle-primary/40 dark:border-circle-dark-hairline dark:bg-circle-dark-canvas" value={reason} onChange={(event) => setReason(event.target.value as ModerationReason)}>{reasons.map((item) => <option key={item} value={item}>{labels[item]}</option>)}</select></label>
          <label className="grid gap-2 font-medium">{labels.note}<textarea className="min-h-11 rounded-xl border border-circle-hairline bg-circle-canvas px-3 py-2 text-sm font-normal outline-none focus-visible:ring-2 focus-visible:ring-circle-primary/40 dark:border-circle-dark-hairline dark:bg-circle-dark-canvas" maxLength={1000} value={note} onChange={(event) => setNote(event.target.value)} /></label>
          {action.isError && <p role="alert" className="text-circle-coral">{labels.error}</p>}
        </div>
      ) : <p role="status">{t.common.loading}</p>}
    </ConfirmModal></div>, document.body,
  );
}
