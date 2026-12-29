'use client';

import React, { useEffect, useRef } from 'react';
import { getUiExt } from '@circle/shared';
import { useLanguageStore } from '../../stores/language.store';
import { PASTEL_WHEEL_COLORS, WHEEL_CANVAS_COLORS } from '../chat/wheel-palette';

export class WheelAudioEngine {
  private ctx: AudioContext | null = null;

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playTick() {
    try {
      const ctx = this.getContext();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(650, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(120, ctx.currentTime + 0.035);
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.035);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.035);
    } catch {
      // It has already stopped or been released.
    }
  }

  playFanfare() {
    try {
      const ctx = this.getContext();
      if (!ctx) return;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        const start = ctx.currentTime + idx * 0.1;
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0, start);
        gain.gain.linearRampToValueAtTime(0.2, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.55);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.55);
      });
    } catch {
      // It has already stopped or been released.
    }
  }
}

export const wheelAudio = new WheelAudioEngine();

export const DEFAULT_SAMPLE_WHEEL_OPTIONS = [
  { optionLabel: 'Phở bò' },
  { optionLabel: 'Bún chả' },
  { optionLabel: 'Cơm tấm' },
  { optionLabel: 'Bánh mì' },
];

export function parseWheelOptionLines(text: string): string[] {
  return text
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
}

export function parseWheelColoredOptions(text: string): { label: string; color: string }[] {
  return parseWheelOptionLines(text).map((label, idx) => ({
    label,
    color: PASTEL_WHEEL_COLORS[idx % PASTEL_WHEEL_COLORS.length]!,
  }));
}

export function shuffleWheelOptionText(text: string): string | null {
  const lines = parseWheelOptionLines(text);
  if (lines.length < 2) return null;
  for (let i = lines.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1)); // NOSONAR — UI wheel shuffle (non-security)
    [lines[i], lines[j]] = [lines[j]!, lines[i]!];
  }
  return lines.join('\n');
}

export function sortWheelOptionText(text: string): string | null {
  const lines = parseWheelOptionLines(text);
  if (lines.length < 2) return null;
  lines.sort((a, b) => a.localeCompare(b, 'vi', { sensitivity: 'base' }));
  return lines.join('\n');
}

export function runWheelSpinAnimation(params: {
  currentRotation: number;
  targetIndex: number;
  totalCount: number;
  durationMs: number;
  soundEnabled: boolean;
  onFrame: (rotation: number) => void;
  onComplete: (finalRotation: number) => void;
}): void {
  const { currentRotation, targetIndex, totalCount, durationMs, soundEnabled, onFrame, onComplete } = params;
  const sliceDeg = 360 / totalCount;
  const targetCenterDeg = targetIndex * sliceDeg + sliceDeg / 2;
  const stopAngle = (360 - (targetCenterDeg % 360)) % 360;
  const currentNorm = currentRotation % 360;
  const extraSpins = 6 * 360;
  let delta = stopAngle - currentNorm;
  if (delta < 0) delta += 360;
  const finalRotation = currentRotation + extraSpins + delta;

  const startTime = performance.now();
  let lastTickAngle = currentRotation;
  onFrame(currentRotation);

  const step = (now: number) => {
    const progress = Math.min((now - startTime) / durationMs, 1);
    const easeOut = 1 - Math.pow(1 - progress, 4);
    const currRot = currentRotation + (finalRotation - currentRotation) * easeOut;

    if (soundEnabled && Math.abs(currRot - lastTickAngle) >= sliceDeg) {
      wheelAudio.playTick();
      lastTickAngle = currRot;
    }

    onFrame(currRot);

    if (progress < 1) {
      requestAnimationFrame(step);
    } else {
      if (soundEnabled) wheelAudio.playFanfare();
      onComplete(finalRotation);
    }
  };

  requestAnimationFrame(step);
}

export function updateWheelLocalRotation<T extends { optionsText: string; rotation: number; isSpinning: boolean; lastResult: string | null }>(
  prev: Record<string, T>,
  wheelId: string,
  rotation: number,
  isSpinning: boolean,
  lastResult?: string,
): Record<string, T> {
  const existing = prev[wheelId] || ({ optionsText: '', rotation: 0, isSpinning: false, lastResult: null } as T);
  return {
    ...prev,
    [wheelId]: {
      ...existing,
      rotation,
      isSpinning,
      ...(lastResult !== undefined ? { lastResult } : {}),
    },
  };
}

export function buildWheelOptionInputs(text: string): { optionLabel: string; color: string | undefined }[] {
  return parseWheelOptionLines(text).map((optionLabel, idx) => ({
    optionLabel,
    color: PASTEL_WHEEL_COLORS[idx % PASTEL_WHEEL_COLORS.length],
  }));
}

export function sortWheelsChronologically<T extends { createdAt?: string | Date; title: string }>(
  rawWheels: T[],
): T[] {
  return [...rawWheels].sort((a, b) => {
    const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    if (timeA !== timeB) return timeA - timeB;
    return a.title.localeCompare(b.title, 'vi', { numeric: true });
  });
}

export const WheelCanvas: React.FC<{
  options: { label: string; color: string }[];
  rotation: number;
  size?: number;
  onClick?: () => void;
}> = ({ options, rotation, size = 260, onClick }) => {
  const locale = useLanguageStore((s) => s.locale);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.scale(dpr, dpr);

    const center = size / 2;
    const radius = center - 1;
    const count = Math.max(options.length, 1);
    const sliceAngle = (2 * Math.PI) / count;

    ctx.clearRect(0, 0, size, size);

    ctx.save();
    ctx.translate(center, center);
    ctx.rotate((rotation * Math.PI) / 180);

    const isDark = typeof document !== 'undefined' && document.documentElement.classList.contains('dark');
    const canvasTheme = isDark ? WHEEL_CANVAS_COLORS.dark : WHEEL_CANVAS_COLORS.light;

    if (options.length === 0) {
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, 2 * Math.PI);
      ctx.fillStyle = canvasTheme.emptyFill;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = canvasTheme.emptyStroke;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = canvasTheme.emptyText;
      const emptyFontSize = size > 420 ? 14 : size > 300 ? 12 : 11;
      ctx.font = `600 ${emptyFontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
      ctx.fillText(getUiExt(locale).noOptionsLeft, 0, 0);
    } else {
      options.forEach((opt, idx) => {
        const startAngle = idx * sliceAngle;
        const endAngle = startAngle + sliceAngle;

        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, radius, startAngle, endAngle);
        ctx.closePath();
        ctx.fillStyle = opt.color || PASTEL_WHEEL_COLORS[idx % PASTEL_WHEEL_COLORS.length]!;
        ctx.fill();

        ctx.save();
        const midAngle = startAngle + sliceAngle / 2;
        ctx.rotate(midAngle);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = canvasTheme.labelText;

        const hubRadius = size > 500 ? 32 : size > 420 ? 28 : size > 300 ? 22 : 18;
        const outerMargin = size > 500 ? 26 : size > 420 ? 24 : size > 300 ? 20 : 14;
        const trackLength = radius - outerMargin - hubRadius;
        const textRadius = hubRadius + trackLength / 2;

        const baseFontSize = size > 500 ? 16 : size > 420 ? 15 : size > 300 ? 13 : size > 250 ? 12 : 11;
        ctx.font = `600 ${baseFontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
        ctx.shadowColor = 'rgba(255, 255, 255, 0.7)';
        ctx.shadowBlur = 2;

        let label = opt.label;
        let measured = ctx.measureText(label).width;
        if (measured > trackLength - 6) {
          const smallerFont = Math.max(baseFontSize - 2, 9);
          ctx.font = `600 ${smallerFont}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
          measured = ctx.measureText(label).width;
          if (measured > trackLength - 6) {
            const charWidth = smallerFont * 0.6;
            const maxLen = Math.max(Math.floor((trackLength - 8) / charWidth), 3);
            label = label.substring(0, maxLen - 1) + '…';
          }
        }

        ctx.fillText(label, textRadius, 0);
        ctx.restore();
      });
    }

    ctx.restore();

    const hubRadius = size > 500 ? 32 : size > 420 ? 28 : size > 300 ? 22 : 18;
    ctx.beginPath();
    ctx.arc(center, center, hubRadius, 0, 2 * Math.PI);
    ctx.fillStyle = canvasTheme.hubFill;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.12)';
    ctx.shadowBlur = 5;
    ctx.shadowOffsetY = 2;
    ctx.fill();
    ctx.shadowColor = 'transparent';

    ctx.lineWidth = 2.5;
    ctx.strokeStyle = canvasTheme.hubStroke;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(center, center, size > 500 ? 12 : size > 420 ? 10 : size > 300 ? 8 : 6, 0, 2 * Math.PI);
    ctx.fillStyle = canvasTheme.accent;
    ctx.fill();
  }, [options, rotation, size, locale]);

  return (
    <div
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.currentTarget.click();
        }
      }}
      onClick={onClick}
      className="relative cursor-pointer transition-transform hover:scale-[1.02] active:scale-[0.99]"
      style={{ width: size, height: size }}
    >
      <canvas ref={canvasRef} style={{ width: size, height: size }} className="rounded-full shadow-lg" />
      <div
        className="absolute top-1/2 -translate-y-1/2 z-20 pointer-events-none drop-shadow-md flex items-center"
        style={{ right: size > 500 ? -32 : size > 420 ? -30 : -26 }}
      >
        <svg
          width={size > 500 ? '44' : size > 420 ? '40' : '34'}
          height={size > 500 ? '30' : size > 420 ? '28' : '24'}
          viewBox="0 0 34 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M 2 12 L 20 3 C 22 2 24 3 24 5.5 V 18.5 C 24 21 22 22 20 21 L 2 12 Z"
            fill={WHEEL_CANVAS_COLORS.light.accent}
            stroke={WHEEL_CANVAS_COLORS.light.hubFill}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <rect
            x="22"
            y="5"
            width="10"
            height="14"
            rx="3.5"
            fill={WHEEL_CANVAS_COLORS.light.accentDark}
            stroke={WHEEL_CANVAS_COLORS.light.hubFill}
            strokeWidth="1.5"
          />
          <circle cx="27" cy="12" r="3" fill={WHEEL_CANVAS_COLORS.light.hubFill} />
          <circle cx="27" cy="12" r="1.5" fill={WHEEL_CANVAS_COLORS.light.accent} />
        </svg>
      </div>
    </div>
  );
};
