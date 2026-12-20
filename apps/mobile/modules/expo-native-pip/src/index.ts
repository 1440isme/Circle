import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';

interface ExpoNativePipNativeModule {
  isSupported(): boolean;
  setAutoEnterEnabled(enabled: boolean, aspectWidth?: number, aspectHeight?: number): boolean;
  enterPictureInPicture(aspectWidth?: number, aspectHeight?: number): boolean;
  exitPictureInPicture(): boolean;
}

const nativeModule: ExpoNativePipNativeModule | null =
  Platform.OS === 'ios' || Platform.OS === 'android'
    ? requireOptionalNativeModule<ExpoNativePipNativeModule>('ExpoNativePip')
    : null;

export const isNativePipSupported = (): boolean => {
  try {
    return nativeModule?.isSupported() ?? false;
  } catch {
    return false;
  }
};

export const setCallPipAutoEnterEnabled = (
  enabled: boolean,
  aspectWidth = 9,
  aspectHeight = 16,
): boolean => {
  try {
    return nativeModule?.setAutoEnterEnabled(enabled, aspectWidth, aspectHeight) ?? false;
  } catch {
    return false;
  }
};

export const enterCallPictureInPicture = (
  aspectWidth = 9,
  aspectHeight = 16,
): boolean => {
  try {
    return nativeModule?.enterPictureInPicture(aspectWidth, aspectHeight) ?? false;
  } catch {
    return false;
  }
};

export const exitCallPictureInPicture = (): boolean => {
  try {
    return nativeModule?.exitPictureInPicture() ?? false;
  } catch {
    return false;
  }
};
