import { NativeModule, requireNativeModule } from 'expo';

/**
 * Native bridge for the ExpoAppAttestation module. Every method maps to
 * one platform: Play Integrity calls exist only on Android, App Attest
 * calls only on iOS; the JS facade in index.ts routes by platform.
 */
declare class ExpoAppAttestationNativeModule extends NativeModule {
  isSupported(): boolean;
  prepareIntegrityProvider(cloudProjectNumber: number): Promise<void>;
  requestIntegrityToken(requestHash: string): Promise<string>;
  generateKey(): Promise<string>;
  attestKey(keyId: string, nonce: string): Promise<string>;
  generateAssertion(keyId: string, nonce: string): Promise<string>;
}

let cached: ExpoAppAttestationNativeModule | null | undefined;

export function getAttestationNativeModule(): ExpoAppAttestationNativeModule | null {
  if (cached === undefined) {
    try {
      cached = requireNativeModule<ExpoAppAttestationNativeModule>('ExpoAppAttestation');
    } catch {
      // Expo Go and web have no native module: attestation is
      // unavailable there and the caller must proceed without it.
      cached = null;
    }
  }
  return cached;
}
