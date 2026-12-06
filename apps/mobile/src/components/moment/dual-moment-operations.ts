export function createPendingDualStep<T>(timeoutMs: number) {
  let resolveStep!: (value: T) => void;
  let rejectStep!: (error: Error) => void;
  const promise = new Promise<T>((resolve, reject) => {
    resolveStep = resolve;
    rejectStep = reject;
  });
  const timer = setTimeout(() => rejectStep(new Error('Dual Moment operation timed out')), timeoutMs);
  return {
    promise,
    resolve(value: T) {
      clearTimeout(timer);
      resolveStep(value);
    },
    reject() {
      clearTimeout(timer);
      rejectStep(new Error('Dual Moment operation failed'));
    },
  };
}

type DualPhotoPair = { mainUri: string; pipUri: string };

export function createDualImageReadiness(timeoutMs: number) {
  const step = createPendingDualStep<void>(timeoutMs);
  const waiting = new Set(['main', 'pip']);
  return {
    promise: step.promise,
    reject: step.reject,
    imageFinished(part: 'main' | 'pip', loaded: boolean) {
      if (!loaded) {
        step.reject();
        return;
      }
      waiting.delete(part);
      if (waiting.size === 0) step.resolve();
    },
  };
}

export async function captureDualMoment(
  captureNative: (() => Promise<DualPhotoPair | null>) | undefined,
  captureSequential: (part: 'main' | 'pip') => Promise<string>,
): Promise<{ mainUri: string | null; pipUri: string | null }> {
  if (captureNative) {
    try {
      const pair = await captureNative();
      if (pair?.mainUri && pair.pipUri && pair.mainUri !== pair.pipUri) return pair;
    } catch {
      // The caller mounts a separate camera session for sequential capture.
    }
  }

  let mainUri: string | null = null;
  try {
    mainUri = await captureSequential('main');
    const pipUri = await captureSequential('pip');
    return { mainUri, pipUri: pipUri && pipUri !== mainUri ? pipUri : null };
  } catch {
    return { mainUri, pipUri: null };
  }
}

export async function composeDualMoment<T>(
  source: DualPhotoPair,
  download: (uri: string, part: 'main' | 'pip') => Promise<string>,
  waitForImages: (pair: DualPhotoPair) => Promise<void>,
  capture: () => Promise<T>,
  downloadTimeoutMs = 15000,
): Promise<T> {
  if (!source.mainUri || !source.pipUri || source.mainUri === source.pipUri) {
    throw new Error('Dual Moment requires two distinct photos');
  }
  const pending = createPendingDualStep<[string, string]>(downloadTimeoutMs);
  void Promise.all([download(source.mainUri, 'main'), download(source.pipUri, 'pip')]).then(
    pending.resolve,
    pending.reject,
  );
  const [mainUri, pipUri] = await pending.promise;
  if (!mainUri || !pipUri) throw new Error('Dual Moment download is incomplete');
  await waitForImages({ mainUri, pipUri });
  return capture();
}

export function getMomentSaveResult(kind: 'single' | 'dual' | 'video'): 'savedSingle' | 'savedDual' | 'saved' {
  if (kind === 'single') return 'savedSingle';
  if (kind === 'dual') return 'savedDual';
  return 'saved';
}
