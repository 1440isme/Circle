'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, ZoomIn, ZoomOut } from 'lucide-react';
import { useLanguageStore } from '../../stores/language.store';

interface SquareImageCropperProps {
  src: string;
  fileName?: string;
  cropShape?: 'circle' | 'square';
  onCancel: () => void;
  onConfirm: (croppedFile: File) => Promise<void> | void;
}

/**
 * Lightweight 1:1 square image cropper with pointer pan and zoom.
 * Produces a square high-resolution File (up to 1920px) for avatar uploads.
 */
export const SquareImageCropper: React.FC<SquareImageCropperProps> = ({
  src,
  fileName = 'avatar.webp',
  cropShape = 'circle',
  onCancel,
  onConfirm,
}) => {
  const t = useLanguageStore((s) => s.t);
  const containerRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const dragStartRef = useRef<{ pointerX: number; pointerY: number; offsetX: number; offsetY: number } | null>(null);

  const [viewportSize, setViewportSize] = useState(264);
  const [naturalSize, setNaturalSize] = useState<{ width: number; height: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0) setViewportSize(rect.width);
    };
    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setNaturalSize(null);
  }, [src]);

  const baseScale = naturalSize
    ? Math.max(viewportSize / naturalSize.width, viewportSize / naturalSize.height)
    : 1;
  const scale = baseScale * zoom;

  const clampOffset = useCallback(
    (x: number, y: number, targetZoom: number) => {
      if (!naturalSize) return { x: 0, y: 0 };
      const targetScale =
        Math.max(viewportSize / naturalSize.width, viewportSize / naturalSize.height) * targetZoom;
      const maxX = Math.max(0, (naturalSize.width * targetScale - viewportSize) / 2);
      const maxY = Math.max(0, (naturalSize.height * targetScale - viewportSize) / 2);
      return {
        x: Math.min(maxX, Math.max(-maxX, x)),
        y: Math.min(maxY, Math.max(-maxY, y)),
      };
    },
    [naturalSize, viewportSize],
  );

  const handleZoomChange = (nextZoom: number) => {
    const clampedZoom = Math.min(3, Math.max(1, nextZoom));
    setZoom(clampedZoom);
    setOffset((prev) => clampOffset(prev.x, prev.y, clampedZoom));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!naturalSize || isExporting) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    dragStartRef.current = {
      pointerX: e.clientX,
      pointerY: e.clientY,
      offsetX: offset.x,
      offsetY: offset.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || !dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.pointerX;
    const dy = e.clientY - dragStartRef.current.pointerY;
    setOffset(clampOffset(dragStartRef.current.offsetX + dx, dragStartRef.current.offsetY + dy, zoom));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    setIsDragging(false);
    dragStartRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!naturalSize || isExporting) return;
    e.preventDefault();
    const delta = -e.deltaY * 0.002;
    handleZoomChange(zoom + delta);
  };

  const handleApplyCrop = async () => {
    const img = imgRef.current;
    if (!img || !naturalSize || isExporting) return;

    setIsExporting(true);
    try {
      const sSize = viewportSize / scale;
      const sx = Math.max(0, naturalSize.width / 2 - (viewportSize / 2 + offset.x) / scale);
      const sy = Math.max(0, naturalSize.height / 2 - (viewportSize / 2 + offset.y) / scale);
      const clampedSSize = Math.min(sSize, naturalSize.width - sx, naturalSize.height - sy);
      const outputSize = Math.min(1920, Math.max(1, Math.round(clampedSSize)));

      const canvas = document.createElement('canvas');
      canvas.width = outputSize;
      canvas.height = outputSize;

      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas 2D context unavailable');

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, sx, sy, clampedSSize, clampedSSize, 0, 0, outputSize, outputSize);

      const exportBlob = (type: string) =>
        new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.92));

      let blob = await exportBlob('image/webp');
      let outType = 'image/webp';
      let ext = 'webp';

      if (!blob || blob.type !== 'image/webp') {
        blob = await exportBlob('image/jpeg');
        outType = 'image/jpeg';
        ext = 'jpg';
      }

      if (!blob) throw new Error('Failed to export cropped image');

      const baseName = fileName.replace(/\.[^.]+$/, '') || 'avatar';
      const croppedFile = new File([blob], `${baseName}.${ext}`, {
        type: outType,
        lastModified: Date.now(),
      });
      await onConfirm(croppedFile);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="flex flex-col items-center gap-4">
      <div
        ref={containerRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        className={`relative w-64 h-64 sm:w-72 sm:h-72 overflow-hidden rounded-2xl bg-black/90 border border-circle-hairline dark:border-circle-dark-hairline select-none touch-none ${
          isDragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          ref={imgRef}
          src={src}
          alt={t.auth.cropAvatarTitle}
          draggable={false}
          onLoad={(e) => {
            const target = e.currentTarget;
            if (target.naturalWidth && target.naturalHeight) {
              setNaturalSize({ width: target.naturalWidth, height: target.naturalHeight });
            }
          }}
          style={
            naturalSize
              ? {
                  position: 'absolute',
                  left: '50%',
                  top: '50%',
                  width: `${naturalSize.width * scale}px`,
                  height: `${naturalSize.height * scale}px`,
                  maxWidth: 'none',
                  maxHeight: 'none',
                  transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px))`,
                }
              : { opacity: 0 }
          }
        />

        {/* Crop guide overlay */}
        <div
          className={`pointer-events-none absolute inset-0 border border-white/75 ${
            cropShape === 'circle'
              ? 'rounded-full shadow-[0_0_0_9999px_rgba(0,0,0,0.48)]'
              : 'rounded-2xl'
          }`}
        />
      </div>

      {/* Zoom control */}
      <div className="flex w-full max-w-[18rem] items-center gap-2.5">
        <button
          type="button"
          onClick={() => handleZoomChange(zoom - 0.15)}
          aria-label={t.auth.zoomOut}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-circle-slate dark:text-circle-dark-muted hover:bg-circle-wash dark:hover:bg-circle-dark-wash transition-colors"
        >
          <ZoomOut className="h-4 w-4" />
        </button>
        <input
          type="range"
          min={1}
          max={3}
          step={0.01}
          value={zoom}
          onChange={(e) => handleZoomChange(Number.parseFloat(e.target.value))}
          aria-label={t.auth.cropAvatarTitle}
          className="h-1.5 w-full cursor-pointer accent-circle-charcoal dark:accent-circle-primary"
        />
        <button
          type="button"
          onClick={() => handleZoomChange(zoom + 0.15)}
          aria-label={t.auth.zoomIn}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-circle-slate dark:text-circle-dark-muted hover:bg-circle-wash dark:hover:bg-circle-dark-wash transition-colors"
        >
          <ZoomIn className="h-4 w-4" />
        </button>
      </div>

      {/* Actions */}
      <div className="flex w-full items-center justify-end gap-2.5 pt-3 border-t border-circle-hairline dark:border-circle-dark-hairline">
        <button
          type="button"
          onClick={onCancel}
          disabled={isExporting}
          className="rounded-lg border border-circle-hairline dark:border-circle-dark-hairline bg-circle-canvas dark:bg-circle-dark-canvas px-4 py-2 text-xs font-semibold text-circle-charcoal dark:text-circle-dark-text hover:bg-circle-hairline/50 transition-colors disabled:opacity-50"
        >
          {t.common.cancel}
        </button>
        <button
          type="button"
          onClick={handleApplyCrop}
          disabled={!naturalSize || isExporting}
          className="flex items-center gap-2 rounded-lg bg-circle-charcoal dark:bg-circle-primary px-5 py-2 text-xs font-bold text-white dark:text-circle-charcoal hover:opacity-90 transition-opacity shadow-xs disabled:opacity-50"
        >
          {isExporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
          <span>{t.common.confirm}</span>
        </button>
      </div>
    </div>
  );
};
