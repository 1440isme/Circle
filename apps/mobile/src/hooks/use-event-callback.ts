import { useCallback, useLayoutEffect, useRef } from 'react';

/** Keep the identity passed to memoized list rows while dispatching to the latest committed handler. */
export function useEventCallback<Args extends unknown[], Result>(handler: (...args: Args) => Result) {
  const latest = useRef(handler);
  useLayoutEffect(() => {
    latest.current = handler;
  }, [handler]);
  return useCallback((...args: Args) => latest.current(...args), []);
}
