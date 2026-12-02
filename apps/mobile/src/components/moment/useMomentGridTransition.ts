import { useCallback, useEffect, useRef, useState, type ElementRef } from 'react';
import { AccessibilityInfo, Animated, Easing, type View } from 'react-native';

export type MomentViewMode = 'feed' | 'grid';
type Mode = MomentViewMode;
type NativeView = ElementRef<typeof View>;
export type MomentArtworkFrame = { x: number; y: number; width: number; height: number };
type Frame = MomentArtworkFrame;
type Artwork = { id: string; uri: string; pipUri: string | null; corner: number };
type Transition = { destination: Mode; artwork: Artwork | null; from: Frame | null; to?: Frame; started: boolean };

const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
const sameFrame = (a: Frame, b: Frame) =>
  Math.abs(a.x - b.x) <= 1 && Math.abs(a.y - b.y) <= 1 &&
  Math.abs(a.width - b.width) <= 1 && Math.abs(a.height - b.height) <= 1;

function measure(view: NativeView, root: NativeView) {
  return new Promise<Frame | null>((resolve) => {
    const timeout = setTimeout(() => resolve(null), 64);
    root.measureInWindow((rootX, rootY, rootWidth, rootHeight) => {
      view.measureInWindow((windowX, windowY, width, height) => {
        clearTimeout(timeout);
        const x = windowX - rootX;
        const y = windowY - rootY;
        const visible = width > 0 && height > 0 &&
          x < rootWidth && x + width > 0 && y < rootHeight && y + height > 0;
        resolve(visible ? { x, y, width, height } : null);
      });
    });
  });
}

export function useMomentGridTransition() {
  const rootRef = useRef<NativeView>(null);
  const frames = useRef({ feed: new Map<string, NativeView>(), grid: new Map<string, NativeView>() });
  const loadedArtwork = useRef({ feed: new Set<string>(), grid: new Set<string>() });
  const running = useRef(false);
  const mounted = useRef(true);
  const reducedMotion = useRef(true);
  const resolveArtwork = useRef<((loaded: boolean) => void) | null>(null);
  const [transition, setTransition] = useState<Transition | null>(null);
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    mounted.current = true;
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (active) reducedMotion.current = enabled;
    }).catch(() => {});
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', (enabled) => {
      reducedMotion.current = enabled;
    });
    return () => {
      active = false;
      mounted.current = false;
      subscription.remove();
      resolveArtwork.current?.(false);
      progress.stopAnimation();
    };
  }, [progress]);

  const register = useCallback((mode: Mode, id: string, node: NativeView | null) => {
    if (node) frames.current[mode].set(id, node);
    else frames.current[mode].delete(id);
  }, []);
  const markArtworkLoaded = useCallback((mode: Mode, id: string, part: 'main' | 'pip') => {
    loadedArtwork.current[mode].add(`${id}:${part}`);
  }, []);
  const pendingArtwork = useRef(new Set<'main' | 'pip'>());
  const artworkLoaded = useCallback((part: 'main' | 'pip') => {
    pendingArtwork.current.delete(part);
    if (pendingArtwork.current.size === 0) resolveArtwork.current?.(true);
  }, []);
  const artworkFailed = useCallback(() => resolveArtwork.current?.(false), []);

  const move = async (destination: Mode, artwork: Artwork | null, changeMode: () => void) => {
    if (running.current) return;
    running.current = true;

    const measureArtwork = (mode: Mode) => {
      const target = artwork && frames.current[mode].get(artwork.id);
      return target && rootRef.current ? measure(target, rootRef.current) : Promise.resolve(null);
    };

    try {
      const from = artwork && !reducedMotion.current
        ? await measureArtwork(destination === 'grid' ? 'feed' : 'grid')
        : null;
      if (!mounted.current) return;

      progress.setValue(0);
      let activeArtwork = from ? artwork : null;
      if (activeArtwork && from) {
        pendingArtwork.current = new Set(activeArtwork.pipUri ? ['main', 'pip'] : ['main']);
        const loaded = await new Promise<boolean>((resolve) => {
          const timeout = setTimeout(() => resolveArtwork.current?.(false), 120);
          resolveArtwork.current = (ready) => {
            clearTimeout(timeout);
            resolveArtwork.current = null;
            resolve(ready);
          };
          setTransition({ destination, artwork: activeArtwork, from, started: false });
        });
        if (!mounted.current) return;
        if (!loaded) activeArtwork = null;
      }

      loadedArtwork.current[destination].clear();
      setTransition({ destination, artwork: activeArtwork, from, started: true });
      changeMode();

      // Mount the incoming list under its own zero-opacity layer before revealing it.
      await nextFrame();
      await nextFrame();
      let previous: Frame | null = null;
      let to: Frame | null = null;
      for (let attempt = 0; activeArtwork && attempt < 12 && mounted.current && !to; attempt++) {
        const frame = await measureArtwork(destination);
        const loaded = loadedArtwork.current[destination];
        const ready = loaded.has(`${activeArtwork.id}:main`) &&
          (!activeArtwork.pipUri || loaded.has(`${activeArtwork.id}:pip`));
        if (frame && previous && sameFrame(frame, previous) && ready) {
          to = frame;
        }
        previous = frame;
        if (!to) await nextFrame();
      }
      if (!mounted.current) return;

      // Keep the loaded source artwork visible until the destination can take over.
      setTransition({ destination, artwork: activeArtwork, from, to: to ?? undefined, started: true });
      await nextFrame();
      if (!mounted.current) return;

      await new Promise<void>((resolve) => {
        Animated.timing(progress, {
          toValue: 1,
          duration: reducedMotion.current ? 0 : to ? 240 : 140,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
          isInteraction: false,
        }).start(() => resolve());
      });
    } finally {
      running.current = false;
      if (mounted.current) setTransition(null);
    }
  };

  return { rootRef, register, transition, progress, move, markArtworkLoaded, artworkLoaded, artworkFailed };
}
