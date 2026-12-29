import { Platform } from 'react-native';
import { requireOptionalNativeModule, type NativeModule } from 'expo';

declare class ExpoNativePipModule extends NativeModule<{
  onPipChange(event: { isInPictureInPicture: boolean }): void;
}> {
  setCallActive(isActive: boolean): void;
}

// iOS shows the call through the picture-in-picture support of react-native-webrtc instead.
const nativeModule =
  Platform.OS === 'android' ? requireOptionalNativeModule<ExpoNativePipModule>('ExpoNativePip') : null;

/** While active, leaving the app shrinks it to a system window instead of cutting the camera and microphone. */
export function setCallPictureInPicture(isActive: boolean): void {
  // Builds made before this function existed still contain the module without it.
  nativeModule?.setCallActive?.(isActive);
}

export function addPictureInPictureListener(listener: (isInPictureInPicture: boolean) => void): () => void {
  const subscription = nativeModule?.addListener('onPipChange', (event) => listener(event.isInPictureInPicture));
  return () => subscription?.remove();
}
