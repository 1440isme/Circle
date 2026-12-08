/**
 * Subscribe to a socket event that is only available asynchronously
 * (issue #249, review of PR #258).
 *
 * `getSocket()` returns a promise. The naive pattern —
 * `getSocket().then(s => s.on(event, handler))` with cleanup reading a
 * local `socket` variable — leaks the listener whenever the effect is
 * cleaned up BEFORE the promise resolves: cleanup sees `null`, and the
 * late resolution then registers a handler that is never removed.
 * Re-running the effect (e.g. when a list dependency changes) stacks
 * duplicate handlers. This helper owns the cancellation flag: cleanup
 * marks the subscription cancelled first, so a late resolution is a
 * no-op, and a resolved socket is unregistered exactly once.
 */

export interface SocketLike {
  on(event: string, handler: (data: any) => void): void;
  off(event: string, handler: (data: any) => void): void;
}

export function subscribeWhenSocketReady(
  getSocket: () => Promise<SocketLike | null>,
  event: string,
  handler: (data: any) => void,
): () => void {
  let cancelled = false;
  let socket: SocketLike | null = null;

  getSocket()
    .then((resolved) => {
      if (cancelled || !resolved) return;
      socket = resolved;
      resolved.on(event, handler);
    })
    .catch(() => {
      // Socket unavailable: no subscription, nothing to clean up.
    });

  return () => {
    cancelled = true;
    socket?.off(event, handler);
    socket = null;
  };
}
