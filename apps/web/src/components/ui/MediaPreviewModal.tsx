'use client';

import NextImage from 'next/image';
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Download,
  X,
  FileText,
  Loader2,
  Music,
  Image as ImageIcon,
  Film,
  FileSpreadsheet,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useLanguageStore } from '../../stores/language.store';
import { Avatar } from './Avatar';

import { getUiExt } from '@circle/shared';

export async function downloadFileToDevice(
  url: string,
  fileName?: string | null,
  onProgress?: (percent: number | null) => void,
) {
  const safeName = fileName || 'download';
  try {
    onProgress?.(0);
    const response = await fetch(url);
    if (!response.ok) throw new Error('Fetch failed');

    const totalHeader = response.headers.get('content-length');
    const total = totalHeader ? Number.parseInt(totalHeader, 10) : 0;
    let blob: Blob;

    if (response.body?.getReader) {
      const reader = response.body.getReader();
      const chunks: Uint8Array[] = [];
      let loaded = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          chunks.push(value);
          loaded += value.byteLength;
          if (total > 0) {
            onProgress?.(Math.min(100, Math.round((loaded / total) * 100)));
          } else {
            onProgress?.(null);
          }
        }
      }
      blob = new Blob(chunks as BlobPart[], {
        type: response.headers.get('content-type') || undefined,
      });
    } else {
      onProgress?.(null);
      blob = await response.blob();
    }

    onProgress?.(100);
    const blobUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = safeName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
  } catch {
    onProgress?.(100);
    const link = document.createElement('a');
    link.href = url;
    link.download = safeName;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    link.remove();
  }
}

function getExtension(fileName?: string | null, url?: string | null): string {
  const fromName = fileName?.split('?')[0].split('#')[0].split('.').pop()?.toLowerCase();
  if (fromName && fromName.length <= 10 && fileName?.includes('.')) {
    return fromName;
  }
  const cleanUrl = url?.split('?')[0].split('#')[0] || '';
  const fromUrl = cleanUrl.split('.').pop()?.toLowerCase();
  return fromUrl && fromUrl.length <= 10 ? fromUrl : '';
}

type PreviewKind = 'image' | 'video' | 'audio' | 'pdf' | 'office' | 'text' | 'other';

function detectPreviewKind(fileName?: string | null, url?: string | null): PreviewKind {
  if (url?.startsWith('data:image/')) return 'image';
  const ext = getExtension(fileName, url);
  if (['jpg', 'jpeg', 'png', 'webp', 'gif', 'svg', 'avif', 'heic', 'heif', 'bmp'].includes(ext)) {
    return 'image';
  }
  if (['mp4', 'webm', 'mov', 'm4v'].includes(ext)) {
    return 'video';
  }
  if (['mp3', 'm4a', 'wav', 'ogg', 'aac'].includes(ext)) {
    return 'audio';
  }
  if (ext === 'pdf') {
    return 'pdf';
  }
  if (['doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx'].includes(ext)) {
    return 'office';
  }
  if (['txt', 'csv', 'json', 'md', 'log'].includes(ext)) {
    return 'text';
  }
  return 'other';
}

function formatBytes(bytes?: number | null): string {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

interface MediaPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  url?: string | null;
  mediaKind?: 'image' | 'video';
  fileName?: string | null;
  fileSize?: number | null;
  senderName?: string | null;
  senderAvatar?: string | null;
  sentAt?: string | Date | null;
  onDownload?: () => Promise<void> | void;
  showDownload?: boolean;
  headerContent?: React.ReactNode;
  headerActions?: React.ReactNode;
  afterDownloadActions?: React.ReactNode;
  subHeader?: React.ReactNode;
  footer?: React.ReactNode;
  contentMaxWidthClass?: string;
  contentStyle?: React.CSSProperties;
  onPrev?: () => void;
  onNext?: () => void;
  prevLabel?: string;
  nextLabel?: string;
  children?: React.ReactNode;
}

export const MediaPreviewModal: React.FC<MediaPreviewModalProps> = ({
  isOpen,
  onClose,
  url = null,
  mediaKind,
  fileName,
  fileSize,
  senderName,
  senderAvatar,
  sentAt,
  onDownload,
  showDownload = true,
  headerContent,
  headerActions,
  afterDownloadActions,
  subHeader,
  footer,
  contentMaxWidthClass = 'max-w-5xl',
  contentStyle,
  onPrev,
  onNext,
  prevLabel,
  nextLabel,
  children,
}) => {
  const { t, locale } = useLanguageStore();
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadPercent, setDownloadPercent] = useState<number | null>(null);
  const [isFrameLoading, setIsFrameLoading] = useState(true);
  const [textContent, setTextContent] = useState<string | null>(null);
  const [textError, setTextError] = useState(false);

  const kind = mediaKind ?? detectPreviewKind(fileName, url);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft' && onPrev) onPrev();
      if (e.key === 'ArrowRight' && onNext) onNext();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, onPrev, onNext]);

  useEffect(() => {
    setIsFrameLoading(true);
    setTextContent(null);
    setTextError(false);

    if (!isOpen || !url || children || kind !== 'text') return;
    let cancelled = false;
    fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error('Failed');
        return res.text();
      })
      .then((txt) => {
        if (!cancelled) setTextContent(txt);
      })
      .catch(() => {
        if (!cancelled) setTextError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, url, kind, children]);

  const formattedSentAt = React.useMemo(() => {
    if (!sentAt) return '';
    try {
      const d = new Date(sentAt);
      if (Number.isNaN(d.getTime())) return '';
      const loc = locale === 'vi' ? 'vi-VN' : 'en-US';
      const timePart = d.toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit' });
      const datePart = d.toLocaleDateString(loc, {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      });
      return `${timePart}, ${datePart}`;
    } catch {
      return '';
    }
  }, [sentAt, locale]);

  if (!isOpen || (!url && !children) || typeof document === 'undefined') return null;

  const handleDownloadClick = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isDownloading) return;
    setIsDownloading(true);
    setDownloadPercent(0);
    try {
      if (onDownload) {
        await onDownload();
      } else if (url) {
        await downloadFileToDevice(url, fileName, (pct) => setDownloadPercent(pct));
      }
    } finally {
      setIsDownloading(false);
      setDownloadPercent(null);
    }
  };

  const renderHeaderIcon = () => {
    switch (kind) {
      case 'image':
        return <ImageIcon className="h-4 w-4 text-circle-primary shrink-0" />;
      case 'video':
        return <Film className="h-4 w-4 text-circle-primary shrink-0" />;
      case 'audio':
        return <Music className="h-4 w-4 text-circle-primary shrink-0" />;
      case 'office':
        return <FileSpreadsheet className="h-4 w-4 text-circle-primary shrink-0" />;
      default:
        return <FileText className="h-4 w-4 text-circle-primary shrink-0" />;
    }
  };

  const resolvedFooter =
    footer !== undefined
      ? footer
      : kind !== 'image' && (fileName || fileSize)
        ? (
          <div className="flex items-center justify-center">
            <div className="inline-flex items-center gap-2 min-w-0 max-w-full px-3.5 py-2 rounded-full bg-white/10 backdrop-blur-md border border-white/10 text-white">
              {renderHeaderIcon()}
              {fileName && (
                <span className="text-xs sm:text-sm font-semibold truncate max-w-[65vw] sm:max-w-md">
                  {fileName}
                </span>
              )}
              {Boolean(fileSize) && (
                <span className="text-[11px] text-white/65 shrink-0">
                  • {formatBytes(fileSize)}
                </span>
              )}
            </div>
          </div>
        )
        : null;

  return createPortal(
    <div role="button" tabIndex={0} onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.currentTarget.click(); } }}
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-black/88 backdrop-blur-sm p-4 sm:p-6 animate-in fade-in duration-150"
      onClick={onClose}
    >
      {/* Top Bar: Custom headerContent or Sender Avatar + Name + Time/Date (2 rows) + Actions + Download + Close */}
      <div role="button" tabIndex={0} onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.currentTarget.click(); } }}
        className={`w-full ${contentMaxWidthClass} flex items-center justify-between gap-3 mb-3 z-10`}
        style={contentStyle}
        onClick={(e) => e.stopPropagation()}
      >
        {headerContent ?? (
          senderName || formattedSentAt ? (
            <div className="flex items-center gap-2.5 min-w-0 px-3 py-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/10 text-white">
              <Avatar
                name={senderName}
                src={senderAvatar}
                size={32}
                variant="user"
                className="border border-white/20"
              />
              <div className="min-w-0 flex flex-col leading-tight">
                {senderName && (
                  <span className="text-xs sm:text-sm font-semibold truncate max-w-[45vw] sm:max-w-xs">
                    {senderName}
                  </span>
                )}
                {formattedSentAt && (
                  <span className="text-[11px] text-white/70 truncate">
                    {formattedSentAt}
                  </span>
                )}
              </div>
            </div>
          ) : (
            <div />
          )
        )}

        <div className="flex items-center gap-2 shrink-0">
          {headerActions}
          {showDownload && (url || onDownload) && (
            <button
              type="button"
              onClick={handleDownloadClick}
              disabled={isDownloading}
              aria-label={kind === 'image' ? t.chat.downloadImage : t.chat.fileDownload}
              title={kind === 'image' ? t.chat.downloadImage : t.chat.fileDownload}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 text-white backdrop-blur-md transition-colors cursor-pointer disabled:opacity-60"
            >
              {isDownloading ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <Download className="h-5 w-5" />
              )}
            </button>
          )}

          {afterDownloadActions}
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 text-white backdrop-blur-md transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Download Progress & Warning Notice */}
      {isDownloading && (
        <div
          role="presentation"
          className={`w-full ${contentMaxWidthClass} mb-2.5 z-10`}
          style={contentStyle}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="rounded-2xl bg-black/75 border border-white/15 px-3.5 py-2.5 text-white backdrop-blur-md space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold">
              <div className="flex items-center gap-2 min-w-0">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-circle-primary shrink-0" />
                <span className="truncate">
                  {downloadPercent !== null
                    ? t.storage.downloadProgress.replace('{percent}', String(downloadPercent))
                    : t.storage.saving}
                </span>
              </div>
              {downloadPercent !== null && (
                <span className="text-[11px] font-bold text-circle-primary shrink-0">
                  {downloadPercent}%
                </span>
              )}
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
              <div
                className={`h-full rounded-full bg-circle-primary transition-all duration-200 ${downloadPercent === null ? 'w-1/2 animate-pulse' : ''}`}
                style={downloadPercent !== null ? { width: `${downloadPercent}%` } : undefined}
              />
            </div>
            <p className="text-[11px] text-white/80">
              {t.storage.loadingStayNotice}
            </p>
          </div>
        </div>
      )}

      {/* Optional SubHeader (inline confirmation / error banner) */}
      {subHeader && (
        <div role="button" tabIndex={0} onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.currentTarget.click(); } }}
          className={`w-full ${contentMaxWidthClass} z-10`}
          style={contentStyle}
          onClick={(e) => e.stopPropagation()}
        >
          {subHeader}
        </div>
      )}

      {/* Embedded Preview Body */}
      <div role="button" tabIndex={0} onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.currentTarget.click(); } }}
        className={`relative flex-1 w-full ${contentMaxWidthClass} flex items-center justify-center min-h-0`}
        style={contentStyle}
        onClick={(e) => e.stopPropagation()}
      >
        {onPrev && (
          <button
            type="button"
            onClick={onPrev}
            aria-label={prevLabel || t.moments.prevStory}
            className="absolute left-2 sm:left-3 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-black/50 hover:bg-black/75 text-white backdrop-blur-sm transition-colors z-30 cursor-pointer"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
        )}

        {onNext && (
          <button
            type="button"
            onClick={onNext}
            aria-label={nextLabel || t.moments.nextStory}
            className="absolute right-2 sm:right-3 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-black/50 hover:bg-black/75 text-white backdrop-blur-sm transition-colors z-30 cursor-pointer"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        )}

        {children ? (
          children
        ) : (
          <>
            {kind === 'image' && url && (
          <NextImage unoptimized width={960} height={960}
            src={url}
            alt={fileName || 'Attachment'}
            className="h-auto max-h-[82vh] max-w-full min-h-[320px] sm:min-h-[420px] object-contain rounded-2xl shadow-2xl select-none"
          />
        )}

        {kind === 'video' && url && (
          <video
            src={url}
            controls
            autoPlay
            playsInline
            className="h-auto max-h-[82vh] max-w-full rounded-2xl shadow-2xl bg-black"
          />
        )}

        {kind === 'audio' && url && (
          <div className="w-full max-w-md rounded-2xl bg-circle-dark-canvas border border-white/10 p-6 shadow-2xl flex flex-col items-center gap-4 text-white">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-circle-primary/15 text-circle-primary">
              <Music className="h-8 w-8" />
            </div>
            <p className="text-sm font-bold text-center break-all">{fileName || 'Audio'}</p>
            <audio src={url} controls autoPlay className="w-full" />
          </div>
        )}

        {(kind === 'pdf' || kind === 'office') && url && (
          <div className="relative w-full h-[80vh] rounded-2xl overflow-hidden bg-white dark:bg-circle-dark-canvas border border-white/15 shadow-2xl">
            {isFrameLoading && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-circle-dark-canvas/90 text-white z-10 pointer-events-none">
                <Loader2 className="h-7 w-7 animate-spin text-circle-primary" />
                <span className="text-xs text-white/75">
                  {getUiExt(locale).loadingPreview}
                </span>
              </div>
            )}
            <iframe
              src={
                kind === 'office'
                  ? `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(url)}`
                  : url
              }
              title={fileName || 'Document preview'}
              onLoad={() => setIsFrameLoading(false)}
              className="w-full h-full border-0 bg-white"
            />
          </div>
        )}

        {kind === 'text' && (
          <div className="w-full h-[80vh] rounded-2xl bg-circle-dark-canvas border border-white/15 shadow-2xl overflow-hidden flex flex-col">
            {textContent !== null ? (
              <pre className="flex-1 p-5 overflow-auto text-xs font-mono text-circle-slate whitespace-pre-wrap break-words custom-scrollbar">
                {textContent}
              </pre>
            ) : textError ? (
              <div className="flex-1 flex flex-col items-center justify-center gap-3 p-6 text-white text-center">
                <FileText className="h-10 w-10 text-circle-primary opacity-80" />
                <p className="text-sm font-semibold">
                  {getUiExt(locale).unableToPreviewThisText}
                </p>
                <button
                  type="button"
                  onClick={handleDownloadClick}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-circle-primary hover:bg-circle-sage text-circle-charcoal text-xs font-bold cursor-pointer"
                >
                  <Download className="h-4 w-4" />
                  <span>{getUiExt(locale).download}</span>
                </button>
              </div>
            ) : (
              <div className="flex-1 flex items-center justify-center">
                <Loader2 className="h-7 w-7 animate-spin text-circle-primary" />
              </div>
            )}
          </div>
        )}

        {kind === 'other' && (
          <div className="w-full max-w-sm rounded-2xl bg-circle-dark-canvas border border-white/15 p-6 shadow-2xl flex flex-col items-center text-center gap-4 text-white">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-circle-primary/15 text-circle-primary">
              <FileText className="h-8 w-8" />
            </div>
            <div className="min-w-0 w-full space-y-1">
              <p className="text-sm font-bold break-all">{fileName || 'File'}</p>
              {Boolean(fileSize) && (
                <p className="text-xs text-white/65">{formatBytes(fileSize)}</p>
              )}
              <p className="text-xs text-white/55 pt-1">
                {getUiExt(locale).inlinePreviewIsNotSupported}
              </p>
            </div>
            <button
              type="button"
              onClick={handleDownloadClick}
              disabled={isDownloading}
              className="inline-flex items-center justify-center gap-2 w-full py-2.5 px-4 rounded-xl bg-circle-primary hover:bg-circle-sage text-circle-charcoal text-xs font-bold shadow-sm transition-all active:scale-95 cursor-pointer"
            >
              {isDownloading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              <span>{getUiExt(locale).download}</span>
            </button>
          </div>
        )}
          </>
        )}
      </div>

      {/* Optional Footer (file name for files, or custom footer e.g. Location pill) */}
      {resolvedFooter && (
        <div role="button" tabIndex={0} onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.currentTarget.click(); } }}
          className={`w-full ${contentMaxWidthClass} mt-3 z-10`}
          style={contentStyle}
          onClick={(e) => e.stopPropagation()}
        >
          {resolvedFooter}
        </div>
      )}
    </div>,
    document.body,
  );
};
