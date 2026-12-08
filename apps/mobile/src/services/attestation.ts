import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import {
  attestAppAttestKey,
  generateAppAttestAssertion,
  generateAppAttestKey,
  isAttestationSupported,
  requestPlayIntegrityToken,
} from '../../modules/expo-app-attestation/src';
import { getApiBaseUrl } from './api';
import { buildAttestationHeaders, nextIosProofKind } from './attestation-headers';

/**
 * Mobile app attestation client (issue #251, PR #260 review fix).
 *
 * For the public auth endpoints, the app fetches a single-use
 * challenge from the backend and answers it with a platform proof:
 * Play Integrity on Android, App Attest on iOS. The backend verifies
 * the proof itself — the platform header alone proves nothing.
 *
 * Every failure path returns no headers: in Expo Go / on the web the
 * native module does not exist, and the backend then simply applies
 * its normal bot protection (which local development disables anyway).
 */

const KEY_ID_STORAGE_KEY = 'circle.appAttest.keyId';
const KEY_REGISTERED_STORAGE_KEY = 'circle.appAttest.registered';

async function fetchChallengeNonce(): Promise<string | null> {
  const response = await fetch(`${getApiBaseUrl()}/auth/attestation/challenge`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });
  if (!response.ok) return null;
  const body = (await response.json()) as { data?: { nonce?: string } };
  return body.data?.nonce ?? null;
}

function resolveCloudProjectNumber(): number {
  const fromEnv = Number(process.env.EXPO_PUBLIC_GOOGLE_CLOUD_PROJECT_NUMBER ?? 0);
  if (Number.isFinite(fromEnv) && fromEnv > 0) return fromEnv;
  const fromConfig = Number(Constants.expoConfig?.extra?.googleCloudProjectNumber ?? 0);
  return Number.isFinite(fromConfig) ? fromConfig : 0;
}

export async function getMobileAttestationHeaders(): Promise<Record<string, string>> {
  try {
    if (Platform.OS !== 'ios' && Platform.OS !== 'android') return {};
    if (!isAttestationSupported()) return {};

    const nonce = await fetchChallengeNonce();
    if (!nonce) return {};

    if (Platform.OS === 'android') {
      const cloudProjectNumber = resolveCloudProjectNumber();
      if (!cloudProjectNumber) return {};
      const token = await requestPlayIntegrityToken(nonce, cloudProjectNumber);
      return buildAttestationHeaders({ kind: 'play-integrity', token, nonce });
    }

    // iOS: one device key, attested once, assertions afterwards.
    let keyId = await SecureStore.getItemAsync(KEY_ID_STORAGE_KEY);
    if (!keyId) {
      keyId = await generateAppAttestKey();
      await SecureStore.setItemAsync(KEY_ID_STORAGE_KEY, keyId);
      await SecureStore.deleteItemAsync(KEY_REGISTERED_STORAGE_KEY);
    }
    const registered = (await SecureStore.getItemAsync(KEY_REGISTERED_STORAGE_KEY)) === '1';
    if (nextIosProofKind(registered) === 'attestation') {
      const token = await attestAppAttestKey(keyId, nonce);
      await SecureStore.setItemAsync(KEY_REGISTERED_STORAGE_KEY, '1');
      return buildAttestationHeaders({ kind: 'attestation', token, nonce, keyId });
    }
    const token = await generateAppAttestAssertion(keyId, nonce);
    return buildAttestationHeaders({ kind: 'assertion', token, nonce, keyId });
  } catch {
    return {};
  }
}

/**
 * Called when an assertion-backed auth request is rejected: the
 * backend may no longer know this device key (fresh database, key
 * rotation), so the next attempt re-registers it with a fresh
 * attestation object instead of asserting forever.
 */
export async function resetAppAttestState(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(KEY_REGISTERED_STORAGE_KEY);
  } catch {
    // Nothing to reset if secure storage is unavailable.
  }
}
