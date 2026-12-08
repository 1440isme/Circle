const assert = require('node:assert/strict');
const test = require('node:test');
const {
  buildAttestationHeaders,
  isAttestedAuthPath,
  nextIosProofKind,
} = require('./attestation-headers.ts');

test('builds Play Integrity headers without a key id', () => {
  assert.deepEqual(
    buildAttestationHeaders({ kind: 'play-integrity', token: 'tok', nonce: 'nonce-1' }),
    {
      'x-attestation-token': 'tok',
      'x-attestation-nonce': 'nonce-1',
      'x-attestation-kind': 'play-integrity',
    },
  );
});

test('builds App Attest headers with the key id', () => {
  const headers = buildAttestationHeaders({
    kind: 'assertion',
    token: 'assertion-b64',
    nonce: 'nonce-2',
    keyId: 'key-1',
  });
  assert.equal(headers['x-attestation-kind'], 'assertion');
  assert.equal(headers['x-attestation-key-id'], 'key-1');
});

test('only the three public auth endpoints are attested', () => {
  assert.equal(isAttestedAuthPath('/auth/login'), true);
  assert.equal(isAttestedAuthPath('/auth/register'), true);
  assert.equal(isAttestedAuthPath('/auth/forgot-password'), true);
  assert.equal(isAttestedAuthPath('/auth/login?x=1'), true);
  assert.equal(isAttestedAuthPath('/auth/me'), false);
  assert.equal(isAttestedAuthPath('/auth/refresh'), false);
  assert.equal(isAttestedAuthPath('/circles'), false);
});

test('iOS attests once, then asserts', () => {
  assert.equal(nextIosProofKind(false), 'attestation');
  assert.equal(nextIosProofKind(true), 'assertion');
});
