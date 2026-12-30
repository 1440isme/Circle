'use client';

import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';

const MARGIN = 12;
const DRAG_THRESHOLD = 4;

interface Position {
  left: number;
  top: number;
}

/** Lets a small fixed window be dragged around the page. It always stays completely visible. */
export function useDraggableWindow<T extends HTMLElement>() {
  const windowRef = useRef<T>(null);
  const dragRef = useRef<(Position & { x: number; y: number; moved: boolean }) | null>(null);
  const [position, setPosition] = useState<Position | null>(null);

  const keepOnScreen = useCallback((left: number, top: number) => {
    const { offsetWidth = 0, offsetHeight = 0 } = windowRef.current ?? {};
    return {
      left: Math.min(Math.max(MARGIN, left), Math.max(MARGIN, window.innerWidth - offsetWidth - MARGIN)),
      top: Math.min(Math.max(MARGIN, top), Math.max(MARGIN, window.innerHeight - offsetHeight - MARGIN)),
    };
  }, []);

  useEffect(() => {
    const onResize = () => setPosition((current) => current && keepOnScreen(current.left, current.top));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [keepOnScreen]);

  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    const element = windowRef.current;
    if (!element || event.button !== 0) return;
    const { left, top } = element.getBoundingClientRect();
    dragRef.current = { x: event.clientX, y: event.clientY, left, top, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    const start = dragRef.current;
    if (!start || !event.buttons) return;
    const [x, y] = [event.clientX - start.x, event.clientY - start.y];
    if (!start.moved && Math.hypot(x, y) < DRAG_THRESHOLD) return;
    start.moved = true;
    setPosition(keepOnScreen(start.left + x, start.top + y));
  };
  /** Tells a click from the end of a drag. */
  const endDrag = () => {
    const wasDragged = dragRef.current?.moved ?? false;
    dragRef.current = null;
    return wasDragged;
  };

  return { windowRef, position, dragHandlers: { onPointerDown, onPointerMove }, endDrag };
}
