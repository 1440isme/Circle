import { getAttestationNativeModule } from './ExpoAppAttestationModule';

/**
 * App attestation proofs for the CIRCLE backend (issue #251).
 *
 * Android uses the Play Integrity standard API: the backend challenge
 * nonce is bound as the request hash, and Google's servers decode and
 * judge the returned token. iOS uses App Attest: a per-device key is
 * generated once, attested once (which registers its public key with
 * the backend), and afterwards produces assertions bound to the
 * SHA-256 of the backend challenge.
 */

export function isAttestationSupported(): boolean {
  const native = getAttestationNativeModule();
  if (!native) return false;
  try {
    return native.isSupported();
  } catch {
    return false;
  }
}

let integrityProviderReady = false;

export async function requestPlayIntegrityToken(
  nonce: string,
  cloudProjectNumber: number,
): Promise<string> {
  const native = getAttestationNativeModule();
  if (!native) throw new Error('Attestation module unavailable');
  if (!integrityProviderReady) {
    await native.prepareIntegrityProvider(cloudProjectNumber);
    integrityProviderReady = true;
  }
  return native.requestIntegrityToken(nonce);
}

export async function generateAppAttestKey(): Promise<string> {
  const native = getAttestationNativeModule();
  if (!native) throw new Error('Attestation module unavailable');
  return native.generateKey();
}

export async function attestAppAttestKey(keyId: string, nonce: string): Promise<string> {
  const native = getAttestationNativeModule();
  if (!native) throw new Error('Attestation module unavailable');
  return native.attestKey(keyId, nonce);
}

export async function generateAppAttestAssertion(keyId: string, nonce: string): Promise<string> {
  const native = getAttestationNativeModule();
  if (!native) throw new Error('Attestation module unavailable');
  return native.generateAssertion(keyId, nonce);
}
