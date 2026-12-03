import { useCallback, useEffect, useRef, useState, type ElementRef } from 'react';
import { Image, PixelRatio, Platform, StyleSheet, View } from 'react-native';
import { captureRef, releaseCapture } from 'react-native-view-shot';
import { createPendingDualStep } from './dual-moment-operations';

const OUTPUT_PIXELS = 720;
const FRAME_POINTS = OUTPUT_PIXELS / PixelRatio.get();

type Job = {
  uri: string;
  step: ReturnType<typeof createPendingDualStep<string>>;
  result: Promise<string>;
};

export function useSquareMomentPhotos() {
  const jobs = useRef(new Map<string, Job>());
  const mounted = useRef(true);
  const [renders, setRenders] = useState<Job[]>([]);

  const preparePhoto = useCallback((uri: string) => {
    const existing = jobs.current.get(uri);
    if (existing) return existing.result;

    const step = createPendingDualStep<string>(3000);
    const result = step.promise.catch(() => uri);
    const job = { uri, step, result };
    jobs.current.set(uri, job);
    setRenders((current) => [...current, job]);
    void result.then(() => {
      if (mounted.current) setRenders((current) => current.filter((entry) => entry !== job));
    });
    return result;
  }, []);

  const reset = useCallback(() => {
    for (const job of jobs.current.values()) {
      job.step.reject();
      void job.result.then((uri) => {
        if (uri !== job.uri) releaseCapture(uri);
      });
    }
    jobs.current.clear();
  }, []);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      reset();
    };
  }, [reset]);

  return { preparePhoto, renders, reset };
}

export function SquareMomentPhoto({ job }: { job: Job }) {
  const frame = useRef<ElementRef<typeof View>>(null);
  const started = useRef(false);
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);

  const capture = async () => {
    if (started.current) return;
    started.current = true;
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    if (!active.current || !frame.current) return;
    const size = Platform.OS === 'ios' ? FRAME_POINTS : OUTPUT_PIXELS;
    try {
      const uri = await captureRef(frame, {
        width: size,
        height: size,
        format: 'jpg',
        quality: 0.85,
        result: 'tmpfile',
        useRenderInContext: true,
      });
      if (active.current) job.step.resolve(uri);
      if (await job.result !== uri) releaseCapture(uri);
    } catch {
      job.step.reject();
    }
  };

  return (
    <View style={styles.hidden} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View ref={frame} collapsable={false} style={styles.frame}>
        <Image source={{ uri: job.uri }} resizeMode="cover" style={StyleSheet.absoluteFill}
          onLoad={() => void capture()} onError={job.step.reject} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hidden: { position: 'absolute', width: 0, height: 0, overflow: 'hidden' },
  frame: { position: 'absolute', width: FRAME_POINTS, height: FRAME_POINTS },
});
