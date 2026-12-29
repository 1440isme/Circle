'use client';

import { useDraggableWindow } from '../../hooks/use-draggable-window';
import type { CallMember } from './CallGrid';
import { CallTile } from './CallTile';

const LONG_SIDE = 176;
const SHORT_SIDE = 112;

/** The own camera in a call with one other member. It floats above their full-screen video. */
export function CallSelfView({ member: { id: _id, ...member }, top }: { member: CallMember; top: number }) {
  const { windowRef, position, dragHandlers, endDrag } = useDraggableWindow<HTMLDivElement>();
  const isUpright = window.innerHeight > window.innerWidth;
  return (
    <div
      ref={windowRef}
      {...dragHandlers}
      onClick={(event) => {
        endDrag();
        event.stopPropagation();
      }}
      style={position ?? { right: 12, top: top + 12 }}
      className="fixed z-10 cursor-grab touch-none overflow-hidden rounded-2xl shadow-2xl ring-1 ring-white/10 active:cursor-grabbing"
    >
      <CallTile
        {...member}
        isNameHidden
        width={isUpright ? SHORT_SIDE : LONG_SIDE}
        height={isUpright ? LONG_SIDE : SHORT_SIDE}
      />
    </div>
  );
}
