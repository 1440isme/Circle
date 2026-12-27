import { useLayoutEffect, useState, type CSSProperties } from 'react';

const MIN_INSET_PX = 80;
const GAP_PX = 20;

/**
 * Keeps scroll-under content clear of a floating toolbar row that may wrap.
 * Attach `toolbarRef` to the row inside the absolutely positioned overlay and
 * spread `contentStyle` on the scroll container. Until the row is measured,
 * the container keeps its own padding classes.
 */
export function useFloatingToolbarInset() {
  const [row, setRow] = useState<HTMLElement | null>(null);
  const [inset, setInset] = useState<number | null>(null);

  useLayoutEffect(() => {
    if (!row) return;

    const measure = () => {
      const overlayTop = row.offsetParent instanceof HTMLElement ? row.offsetParent.offsetTop : 0;
      setInset(Math.max(MIN_INSET_PX, overlayTop + row.offsetTop + row.offsetHeight + GAP_PX));
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(row);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [row]);

  const contentStyle: CSSProperties | undefined = inset === null ? undefined : { paddingTop: inset };
  return { toolbarRef: setRow, contentStyle };
}
