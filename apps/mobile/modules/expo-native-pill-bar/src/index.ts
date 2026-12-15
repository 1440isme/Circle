import { Platform, type StyleProp, type ViewStyle } from 'react-native';
import { requireNativeView, requireOptionalNativeModule } from 'expo';
import type { ComponentType } from 'react';

export interface NativePillBarItem {
  key: string;
  title?: string;
  symbol: string;
  selectedSymbol?: string;
  accessibilityLabel: string;
}

export interface NativePillBarSelectEvent {
  nativeEvent: {
    index: number;
    key: string;
    reselected: boolean;
  };
}

export interface NativePillBarViewProps {
  items: NativePillBarItem[];
  selectedIndex: number;
  colorScheme?: 'auto' | 'light' | 'dark';
  tintColor?: string;
  onSelect?: (event: NativePillBarSelectEvent) => void;
  style?: StyleProp<ViewStyle>;
}

interface ExpoNativePillBarModuleType {
  isLiquidGlassPillSupported(): boolean;
}

const nativeModule =
  Platform.OS === 'ios'
    ? requireOptionalNativeModule<ExpoNativePillBarModuleType>('ExpoNativePillBar')
    : null;

export const isNativePillBarAvailable: boolean = (() => {
  if (!nativeModule) return false;
  try {
    return Boolean(nativeModule.isLiquidGlassPillSupported());
  } catch {
    return false;
  }
})();

export const NativePillBarView: ComponentType<NativePillBarViewProps> | null =
  isNativePillBarAvailable
    ? (requireNativeView('ExpoNativePillBar') as ComponentType<NativePillBarViewProps>)
    : null;
