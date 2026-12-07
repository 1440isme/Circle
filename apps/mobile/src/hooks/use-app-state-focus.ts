import { AppState, type AppStateStatus, Platform } from 'react-native';
import { focusManager } from '@tanstack/react-query';

let isFocusManagerWired = false;

/**
 * J3 — Wires React Query's focusManager to React Native's AppState so queries
 * pause background polling/refetches when the app is backgrounded and resume
 * cleanly when returning to the foreground. Idempotent.
 */
export function ensureReactQueryFocusManager(): void {
  if (isFocusManagerWired || Platform.OS === 'web') {
    return;
  }
  isFocusManagerWired = true;

  focusManager.setEventListener((handleFocus) => {
    const subscription = AppState.addEventListener('change', (status: AppStateStatus) => {
      handleFocus(status === 'active');
    });

    return () => {
      subscription.remove();
    };
  });
}
