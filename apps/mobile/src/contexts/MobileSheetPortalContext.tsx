import { createContext, useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
import { BackHandler, Modal, StyleSheet, View, type ViewProps } from 'react-native';
import { CallOverlayOutlet } from './CallContext';

type PortalNode = ViewProps['children'];

interface PortalEntry {
  key: string;
  node: PortalNode;
  onDismiss?: () => void;
}

class PortalStore {
  private entries: PortalEntry[] = [];
  private listeners = new Set<() => void>();

  mount(key: string, node: PortalNode, onDismiss?: () => void) {
    const idx = this.entries.findIndex((e) => e.key === key);
    if (idx === -1) {
      this.entries = [...this.entries, { key, node, onDismiss }];
    } else {
      const next = [...this.entries];
      next[idx] = { key, node, onDismiss };
      this.entries = next;
    }
    this.notify();
  }

  unmount(key: string) {
    if (!this.entries.some((e) => e.key === key)) return;
    this.entries = this.entries.filter((e) => e.key !== key);
    this.notify();
  }

  dismissTop(): boolean {
    if (this.entries.length === 0) return false;
    const top = this.entries[this.entries.length - 1];
    top?.onDismiss?.();
    return Boolean(top?.onDismiss);
  }

  getEntries(): PortalEntry[] {
    return this.entries;
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify() {
    this.listeners.forEach((l) => l());
  }
}

interface MobileSheetPortalContextValue {
  isInsideModal: boolean;
  mount: (key: string, node: PortalNode, onDismiss?: () => void) => void;
  unmount: (key: string) => void;
  dismissTop: () => boolean;
}

const MobileSheetPortalContext = createContext<MobileSheetPortalContextValue | null>(null);

export function useMobileSheetPortal() {
  return useContext(MobileSheetPortalContext);
}

function PortalOutlet({ store, handleHardwareBack }: { store: PortalStore; handleHardwareBack: boolean }) {
  const [entries, setEntries] = useState<PortalEntry[]>(() => store.getEntries());

  useEffect(() => {
    setEntries(store.getEntries());
    return store.subscribe(() => {
      setEntries(store.getEntries());
    });
  }, [store]);

  useEffect(() => {
    if (!handleHardwareBack || entries.length === 0) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      return store.dismissTop();
    });
    return () => sub.remove();
  }, [handleHardwareBack, entries.length, store]);

  if (entries.length === 0) return null;

  return (
    <View
      style={[StyleSheet.absoluteFill, styles.portalLayer]}
      pointerEvents="box-none"
      collapsable={false}
    >
      {entries.map((entry) => (
        <View
          key={entry.key}
          style={StyleSheet.absoluteFill}
          pointerEvents="box-none"
          collapsable={false}
        >
          {entry.node}
        </View>
      ))}
    </View>
  );
}

/**
 * Host layer for portaling bottom sheets & reaction/voter popups above nested <Modal> boundaries.
 * Place inside any fullScreen <Modal> (with `isModal`) and at the app root so nested sheets
 * never get trapped behind a parent <Modal> on iOS or Android.
 */
export function MobileOverlayHost({
  isModal = false,
  children,
}: {
  isModal?: boolean;
  children: PortalNode;
}) {
  const storeRef = useRef<PortalStore | null>(null);
  if (!storeRef.current) {
    storeRef.current = new PortalStore();
  }
  const store = storeRef.current;

  const value = useMemo<MobileSheetPortalContextValue>(
    () => ({
      isInsideModal: isModal,
      mount: (key, node, onDismiss) => store.mount(key, node, onDismiss),
      unmount: (key) => store.unmount(key),
      dismissTop: () => store.dismissTop(),
    }),
    [isModal, store],
  );

  return (
    <MobileSheetPortalContext.Provider value={value}>
      <View style={styles.root} collapsable={false}>
        {children}
        <PortalOutlet store={store} handleHardwareBack={isModal} />
        <CallOverlayOutlet />
      </View>
    </MobileSheetPortalContext.Provider>
  );
}

export function useRegisterOverlayPortal(
  active: boolean,
  node: PortalNode,
  onDismiss?: () => void,
) {
  const portal = useMobileSheetPortal();
  const key = useId();

  const onDismissRef = useRef(onDismiss);
  useEffect(() => {
    onDismissRef.current = onDismiss;
  }, [onDismiss]);

  useEffect(() => {
    if (!portal) return;
    if (active) {
      portal.mount(key, node, () => onDismissRef.current?.());
    } else {
      portal.unmount(key);
    }
  }, [active, key, node, portal]);

  useEffect(() => {
    return () => {
      portal?.unmount(key);
    };
  }, [key, portal]);

  return portal;
}

/**
 * Renders overlay content either via the enclosing MobileOverlayHost portal (when nested inside a Modal)
 * or inside a standalone transparent fade Modal.
 */
export function MobilePortalModalHost({
  visible,
  onRequestClose,
  children,
}: {
  visible: boolean;
  onRequestClose?: () => void;
  children: PortalNode;
}) {
  const activePortal = useMobileSheetPortal();
  const shouldPortal = Boolean(visible && activePortal?.isInsideModal);
  const portal = useRegisterOverlayPortal(shouldPortal, visible ? children : null, onRequestClose);

  if (!visible) return null;
  if (shouldPortal && portal?.isInsideModal) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onRequestClose}
    >
      {children}
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  portalLayer: {
    zIndex: 9999,
    elevation: 9999,
  },
});
