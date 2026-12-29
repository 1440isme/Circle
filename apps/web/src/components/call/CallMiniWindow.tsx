'use client';

import React from 'react';
import { useDraggableWindow } from '../../hooks/use-draggable-window';
import { useLanguageStore } from '../../stores/language.store';
import type { CallMember } from './CallGrid';
import { CallTile } from './CallTile';

interface CallMiniWindowProps {
  label: string;
  member: CallMember;
  status: string;
  onExpand: () => void;
  children: React.ReactNode;
}

const WIDTH = 248;
const TILE_HEIGHT = 140;

/** The minimized call. It floats above the workspace, so chat and tools stay usable during the call. */
export function CallMiniWindow({ label, member, status, onExpand, children }: CallMiniWindowProps) {
  const t = useLanguageStore((s) => s.t);
  const { windowRef, position, dragHandlers, endDrag } = useDraggableWindow<HTMLElement>();
  const expand = () => {
    if (!endDrag()) onExpand();
  };

  const { id: _id, ...tile } = member;
  return (
    <section
      ref={windowRef}
      aria-label={label}
      style={{ width: WIDTH, ...(position ?? { right: 16, top: 72 }) }}
      className="fixed z-[80] overflow-hidden rounded-2xl border border-white/10 bg-circle-dark-surface text-white shadow-2xl animate-fadeIn"
    >
      <button
        type="button"
        aria-label={t.calls.expandCall}
        title={t.calls.expandCall}
        {...dragHandlers}
        onClick={expand}
        className="block w-full cursor-grab touch-none active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-circle-dark-primary"
      >
        <CallTile {...tile} width={WIDTH - 2} height={TILE_HEIGHT} statusLabel={tile.statusLabel ?? status} />
      </button>
      <div className="flex items-center justify-center p-2">{children}</div>
    </section>
  );
}
