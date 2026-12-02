import React, { createContext, useContext } from 'react';

/**
 * PagerLock — coordinates in-page horizontal gestures (swipe-to-reply,
 * Moments mode swipe, edge-swipe back) with the Circle workspace's
 * horizontal tab pager.
 *
 * The workspace pager is a plain React Native ScrollView: when an in-page
 * gesture (react-native-gesture-handler) activates, it locks the pager via
 * this context (`scrollEnabled={false}`) so the page does not drag along,
 * and unlocks when the gesture finalizes. The context default is a no-op,
 * so components used outside the workspace (e.g. chat opened elsewhere)
 * work unchanged.
 */
export interface PagerLockValue {
  locked: boolean;
  setLocked: (locked: boolean) => void;
}

const NOOP_LOCK: PagerLockValue = { locked: false, setLocked: () => {} };

export const PagerLockContext = createContext<PagerLockValue>(NOOP_LOCK);

export function usePagerLock(): PagerLockValue {
  return useContext(PagerLockContext);
}
