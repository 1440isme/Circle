import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';

interface PagerLockContextValue {
  isPagerLocked: boolean;
  lockPager: (key: string) => void;
  unlockPager: (key: string) => void;
  setPagerLocked: (key: string, locked: boolean) => void;
}

const PagerLockContext = createContext<PagerLockContextValue>({
  isPagerLocked: false,
  lockPager: () => {},
  unlockPager: () => {},
  setPagerLocked: () => {},
});

export const PagerLockProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const activeLocksRef = useRef<Set<string>>(new Set());
  const [isPagerLocked, setIsPagerLocked] = useState(false);

  const syncLockState = useCallback(() => {
    const nextLocked = activeLocksRef.current.size > 0;
    setIsPagerLocked((prev) => (prev === nextLocked ? prev : nextLocked));
  }, []);

  const lockPager = useCallback(
    (key: string) => {
      if (!activeLocksRef.current.has(key)) {
        activeLocksRef.current.add(key);
        syncLockState();
      }
    },
    [syncLockState],
  );

  const unlockPager = useCallback(
    (key: string) => {
      if (activeLocksRef.current.delete(key)) {
        syncLockState();
      }
    },
    [syncLockState],
  );

  const setPagerLocked = useCallback(
    (key: string, locked: boolean) => {
      if (locked) {
        lockPager(key);
      } else {
        unlockPager(key);
      }
    },
    [lockPager, unlockPager],
  );

  const value = useMemo(
    () => ({ isPagerLocked, lockPager, unlockPager, setPagerLocked }),
    [isPagerLocked, lockPager, unlockPager, setPagerLocked],
  );

  return <PagerLockContext.Provider value={value}>{children}</PagerLockContext.Provider>;
};

export const usePagerLock = () => useContext(PagerLockContext);
