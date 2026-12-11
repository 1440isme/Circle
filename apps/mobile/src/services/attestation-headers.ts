/**
 * Header assembly for mobile app attestation (issue #251, PR #260
 * review fix). Pure functions only — the IO lives in attestation.ts —
 * so the exact wire format the backend verifies is unit-testable.
 *
 * The `x-client-platform: mobile` header by itself is a client claim
 * and never exempts a request from bot protection. The exemption comes
 * from these headers: a platform proof (Play Integrity token or App
 * Attest object/assertion) bound to the server-issued nonce.
 */

export type AttestationProof =
  | { kind: 'play-integrity'; token: string; nonce: string }
  | { kind: 'attestation' | 'assertion'; token: string; nonce: string; keyId: string };

export function buildAttestationHeaders(proof: AttestationProof): Record<string, string> {
  const headers: Record<string, string> = {
    'x-attestation-token': proof.token,
    'x-attestation-nonce': proof.nonce,
    'x-attestation-kind': proof.kind,
  };
  if (proof.kind === 'attestation' || proof.kind === 'assertion') {
    headers['x-attestation-key-id'] = proof.keyId;
  }
  return headers;
}

/** Public auth endpoints the backend protects with Turnstile/attestation. */
export const ATTESTED_AUTH_PATHS = ['/auth/register', '/auth/login', '/auth/forgot-password'];

export function isAttestedAuthPath(endpoint: string): boolean {
  const path = __stripEdgeChars(endpoint.split('?')[0]!, '/');
  return ATTESTED_AUTH_PATHS.includes(path);
}

/**
 * iOS proof selection: a device key must be attested once (which
 * registers its public key with the backend); after that, assertions.
 */
export function nextIosProofKind(keyRegistered: boolean): 'attestation' | 'assertion' {
  return keyRegistered ? 'assertion' : 'attestation';
}

function __stripEdgeChars(value: string, chars: string, leading = false): string {
  let s = 0, e = value.length;
  if (leading) while (s < e && chars.includes(value.charAt(s))) s++;
  while (e > s && chars.includes(value.charAt(e - 1))) e--;
  return value.slice(s, e);
}
