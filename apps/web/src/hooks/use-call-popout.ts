'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

interface DocumentPictureInPicture {
  requestWindow(options: { width: number; height: number }): Promise<Window>;
}

function getDocumentPictureInPicture(): DocumentPictureInPicture | undefined {
  if (typeof window === 'undefined') return undefined;
  return (window as Window & { documentPictureInPicture?: DocumentPictureInPicture }).documentPictureInPicture;
}

function copyAppearance(target: Document) {
  const { documentElement, head } = document;
  target.documentElement.className = documentElement.className;
  target.documentElement.lang = documentElement.lang;
  target.title = document.title;
  head.querySelectorAll<HTMLLinkElement | HTMLStyleElement>('link[rel="stylesheet"], style').forEach((source) => {
    const copy = target.importNode(source, true);
    if (source instanceof HTMLLinkElement && copy instanceof HTMLLinkElement) copy.href = source.href;
    else if (source instanceof HTMLStyleElement && source.sheet) {
      copy.textContent = Array.from(source.sheet.cssRules, (rule) => rule.cssText).join('\n');
    }
    target.head.appendChild(copy);
  });
}

/**
 * An always-on-top window for the call. The caller renders into it with a React portal, so the media
 * elements and buttons keep working. Browsers without this API use the in-page mini window instead.
 */
export function useCallPopout() {
  const [popout, setPopout] = useState<Window | null>(null);
  const popoutRef = useRef<Window | null>(null);

  const close = useCallback(() => {
    popoutRef.current?.close();
    popoutRef.current = null;
    setPopout(null);
  }, []);

  const open = useCallback(async () => {
    const api = getDocumentPictureInPicture();
    if (!api) return false;
    try {
      const opened = await api.requestWindow({ width: 360, height: 480 });
      copyAppearance(opened.document);
      opened.addEventListener('pagehide', () => {
        if (popoutRef.current !== opened) return;
        popoutRef.current = null;
        setPopout(null);
      });
      popoutRef.current = opened;
      setPopout(opened);
      return true;
    } catch (error) {
      console.warn('[Call] Pop-out window was refused:', error);
      return false;
    }
  }, []);

  useEffect(() => close, [close]);

  return { popout, isSupported: Boolean(getDocumentPictureInPicture()), open, close };
}
