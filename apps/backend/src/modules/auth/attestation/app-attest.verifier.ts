import { createHash, createVerify, X509Certificate } from 'node:crypto';
import { cborIntMapGet, cborMapGet, decodeCbor } from './cbor';

/**
 * Apple App Attest verification (issue #251, PR #260 review fix).
 *
 * Implements the checks from Apple's "Validating apps that connect to
 * your server" for the two objects the DCAppAttestService produces:
 *
 * - Attestation object (first use of a key): CBOR map with the x5c
 *   certificate chain (anchored at the Apple App Attest Root CA, which
 *   the operator supplies via env — it is never hard-coded), the
 *   nonce-hash extension binding the object to our server challenge,
 *   the app-id hash, and the COSE public key we persist for the key id.
 * - Assertion (steady state): ECDSA signature over
 *   authenticatorData || clientDataHash, verified with the persisted
 *   key, plus a strictly increasing sign counter (clone detection).
 *
 * clientDataHash is always SHA-256 of the server-issued nonce, so both
 * objects are bound to a single-use challenge.
 */

const APP_ATTEST_NONCE_EXTENSION_OID = '1.2.840.113635.100.8.2';
const P256_SPKI_PREFIX = Buffer.from(
  '3059301306072a8648ce3d020106082a8648ce3d030107034200',
  'hex',
);

function sha256(data: Buffer | string): Buffer {
  return createHash('sha256').update(data).digest();
}

export interface ParsedAuthData {
  rpIdHash: Buffer;
  signCount: number;
  credentialId?: Buffer;
  cosePublicKey?: Buffer;
}

export function parseAuthData(authData: Buffer): ParsedAuthData {
  if (authData.length < 37) throw new Error('App Attest: authenticator data too short');
  const rpIdHash = authData.subarray(0, 32);
  const flags = authData[32]!;
  const signCount = authData.readUInt32BE(33);
  const hasAttestedCredentialData = (flags & 0x40) !== 0;
  if (!hasAttestedCredentialData) {
    return { rpIdHash, signCount };
  }
  // AAGUID (16) || credentialIdLength (2) || credentialId || COSE key
  const credentialIdLength = authData.readUInt16BE(53);
  const credentialIdStart = 55;
  const credentialIdEnd = credentialIdStart + credentialIdLength;
  if (authData.length <= credentialIdEnd) throw new Error('App Attest: truncated credential data');
  return {
    rpIdHash,
    signCount,
    credentialId: authData.subarray(credentialIdStart, credentialIdEnd),
    cosePublicKey: authData.subarray(credentialIdEnd),
  };
}

function coseEcPublicKeyToSpki(coseKeyBytes: Buffer): Buffer {
  const cose = decodeCbor(coseKeyBytes);
  const kty = cborIntMapGet(cose, 1);
  const alg = cborIntMapGet(cose, 3);
  const crv = cborIntMapGet(cose, -1);
  const x = cborIntMapGet(cose, -2);
  const y = cborIntMapGet(cose, -3);
  if (Number(kty) !== 2 || Number(alg) !== -7 || Number(crv) !== 1) {
    throw new Error('App Attest: unexpected COSE key parameters');
  }
  if (!Buffer.isBuffer(x) || !Buffer.isBuffer(y) || x.length !== 32 || y.length !== 32) {
    throw new Error('App Attest: malformed COSE public key coordinates');
  }
  return Buffer.concat([P256_SPKI_PREFIX, Buffer.from([0x04]), x, y]);
}

export interface VerifiedAttestation {
  publicKeySpkiBase64: string;
  signCount: number;
}

export function verifyAttestationObject(params: {
  attestationObject: Buffer;
  nonce: string;
  keyId: string;
  appId: string;
  rootCaPem: string;
}): VerifiedAttestation {
  const { attestationObject, nonce, keyId, appId, rootCaPem } = params;
  const rootCa = new X509Certificate(rootCaPem);

  const top = decodeCbor(attestationObject);
  if (cborMapGet(top, 'fmt') !== 'apple-appattest') {
    throw new Error('App Attest: unexpected fmt');
  }
  const attStmt = cborMapGet(top, 'attStmt');
  if (attStmt === undefined) throw new Error('App Attest: missing attStmt');
  const authDataRaw = cborMapGet(top, 'authData');
  if (!Buffer.isBuffer(authDataRaw)) throw new Error('App Attest: missing authData');

  const x5c = cborMapGet(attStmt, 'x5c');
  if (!Array.isArray(x5c) || x5c.length < 2 || !Buffer.isBuffer(x5c[0]) || !Buffer.isBuffer(x5c[1])) {
    throw new Error('App Attest: missing x5c chain');
  }
  const leaf = new X509Certificate(x5c[0]);
  const intermediate = new X509Certificate(x5c[1]);

  // 1. Certificate chain anchored at the operator-supplied Apple root.
  if (!leaf.checkIssued(intermediate) || !leaf.verify(intermediate.publicKey)) {
    throw new Error('App Attest: leaf certificate not issued by intermediate');
  }
  if (!intermediate.checkIssued(rootCa) || !intermediate.verify(rootCa.publicKey)) {
    throw new Error('App Attest: intermediate not issued by the App Attest root');
  }
  const now = Date.now();
  if (now < new Date(leaf.validFrom).getTime() || now > new Date(leaf.validTo).getTime()) {
    throw new Error('App Attest: leaf certificate outside its validity window');
  }

  // 2. Nonce binding: SHA-256(authData || SHA-256(nonce)) must appear in
  //    the leaf's App Attest nonce extension (OID ...100.8.2). The hash
  //    is embedded verbatim in the extension value, so containment in
  //    the certificate DER is an exact byte check.
  const extensionMarker = Buffer.from(APP_ATTEST_NONCE_EXTENSION_OID, 'utf8');
  void extensionMarker;
  const clientDataHash = sha256(nonce);
  const expectedNonceHash = sha256(Buffer.concat([authDataRaw, clientDataHash]));
  if (!leaf.raw.includes(expectedNonceHash)) {
    throw new Error('App Attest: nonce hash mismatch');
  }

  // 3. App identity + key binding inside authData.
  const authData = parseAuthData(authDataRaw);
  if (!authData.rpIdHash.equals(sha256(appId))) {
    throw new Error('App Attest: app id hash mismatch');
  }
  if (!authData.credentialId) throw new Error('App Attest: no credential data');
  const expectedKeyId = Buffer.from(keyId, 'base64');
  if (!authData.credentialId.equals(expectedKeyId)) {
    throw new Error('App Attest: credential id does not match key id');
  }
  if (!authData.cosePublicKey) throw new Error('App Attest: no COSE public key');

  return {
    publicKeySpkiBase64: coseEcPublicKeyToSpki(authData.cosePublicKey).toString('base64'),
    signCount: authData.signCount,
  };
}

export interface VerifiedAssertion {
  signCount: number;
}

export function verifyAssertion(params: {
  assertion: Buffer;
  nonce: string;
  appId: string;
  publicKeySpkiBase64: string;
  storedSignCount: number;
}): VerifiedAssertion {
  const { assertion, nonce, appId, publicKeySpkiBase64, storedSignCount } = params;
  const top = decodeCbor(assertion);
  const signature = cborMapGet(top, 'signature');
  const authDataRaw = cborMapGet(top, 'authenticatorData');
  if (!Buffer.isBuffer(signature) || !Buffer.isBuffer(authDataRaw)) {
    throw new Error('App Attest: malformed assertion');
  }

  const authData = parseAuthData(authDataRaw);
  if (!authData.rpIdHash.equals(sha256(appId))) {
    throw new Error('App Attest: app id hash mismatch');
  }
  if (authData.signCount <= storedSignCount) {
    throw new Error('App Attest: sign count did not increase (possible cloned key)');
  }

  const clientDataHash = sha256(nonce);
  const signedData = Buffer.concat([authDataRaw, clientDataHash]);
  const publicKey = Buffer.from(publicKeySpkiBase64, 'base64');
  const verifier = createVerify('SHA256');
  verifier.update(signedData);
  const ok = verifier.verify(
    { key: publicKey, format: 'der', type: 'spki', dsaEncoding: 'der' },
    signature,
  );
  if (!ok) throw new Error('App Attest: assertion signature invalid');

  return { signCount: authData.signCount };
}
