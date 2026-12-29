'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { getCallStageLayout } from '@circle/shared';
import { CallTile, type CallTileProps } from './CallTile';

export type CallMember = Omit<CallTileProps, 'width' | 'height' | 'isNameHidden' | 'isUnboxed' | 'labelInset'> & {
  id: string;
};

/** Fills its box edge to edge with every member, from one to a full call, without scrolling. */
export function CallGrid({
  members,
  ...tileProps
}: { members: CallMember[] } & Pick<CallTileProps, 'isUnboxed' | 'labelInset'>) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const measure = () => setSize({ width: container.clientWidth, height: container.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  const sharedIndex = members.findIndex(({ isScreen, video }) => isScreen && video);
  const tiles = getCallStageLayout(members.length, sharedIndex, size.width, size.height);

  return (
    <div ref={containerRef} className="relative h-full w-full overflow-hidden">
      {members.map(({ id, ...member }, index) => {
        const tile = tiles[index];
        return (
          tile && (
            <div key={id} className="absolute" style={{ left: tile.x, top: tile.y }}>
              <CallTile {...member} {...tileProps} width={tile.width} height={tile.height} />
            </div>
          )
        );
      })}
    </div>
  );
}
