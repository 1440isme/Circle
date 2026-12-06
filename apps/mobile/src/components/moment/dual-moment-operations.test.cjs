const assert = require('node:assert/strict');
const test = require('node:test');
const {
  captureDualMoment,
  composeDualMoment,
  createDualImageReadiness,
  createPendingDualStep,
  getMomentSaveResult,
} = require('./dual-moment-operations.ts');

const pair = { mainUri: 'main.jpg', pipUri: 'pip.jpg' };

test('native Dual keeps both captures and skips sequential capture', async () => {
  const result = await captureDualMoment(async () => pair, () => assert.fail('unexpected fallback'));
  assert.deepEqual(result, pair);
});

test('sequential Dual waits for the second camera readiness signal', async () => {
  const secondCamera = createPendingDualStep(1000);
  let secondCaptures = 0;
  const result = captureDualMoment(undefined, async (part) => {
    if (part === 'main') return pair.mainUri;
    await secondCamera.promise;
    secondCaptures++;
    return pair.pipUri;
  });
  await Promise.resolve();
  assert.equal(secondCaptures, 0);
  secondCamera.resolve();
  assert.deepEqual(await result, pair);
  assert.equal(secondCaptures, 1);
});

test('a second-camera failure leaves only the main capture available for explicit selection', async () => {
  const result = await captureDualMoment(undefined, async (part) => {
    if (part === 'main') return pair.mainUri;
    throw new Error('camera busy');
  });
  assert.deepEqual(result, { mainUri: pair.mainUri, pipUri: null });
});

test('native failure falls back to a new camera session even with no existing camera', async () => {
  const parts = [];
  const result = await captureDualMoment(async () => { throw new Error('native session failed'); }, async (part) => {
    parts.push(part);
    return part === 'main' ? pair.mainUri : pair.pipUri;
  });
  assert.deepEqual(parts, ['main', 'pip']);
  assert.deepEqual(result, pair);
});

test('a missing or duplicate second photo cannot become a successful Dual capture', async () => {
  for (const second of ['', pair.mainUri]) {
    const result = await captureDualMoment(undefined, async (part) => part === 'main' ? pair.mainUri : second);
    assert.deepEqual(result, { mainUri: pair.mainUri, pipUri: null });
  }
});

test('a failed PiP download never loads or composites the main photo alone', async () => {
  await assert.rejects(composeDualMoment(pair, async (uri, part) => {
    if (part === 'main') return uri;
    throw new Error('PiP download failed');
  }, () => assert.fail('unexpected image load'), () => assert.fail('unexpected capture')));
});

test('a pending PiP download times out without attempting a composite', async () => {
  await assert.rejects(composeDualMoment(pair, (uri, part) =>
    part === 'main' ? Promise.resolve(uri) : new Promise(() => {}),
  () => assert.fail('unexpected image load'), () => assert.fail('unexpected capture'), 5), /timed out/);
});

test('a slow PiP image blocks capture until readiness, and timeout blocks it entirely', async () => {
  const ready = createDualImageReadiness(1000);
  let captures = 0;
  const saving = composeDualMoment(pair, async (uri) => uri, () => ready.promise, async () => {
    captures++;
    return 'composite.jpg';
  });
  ready.imageFinished('main', true);
  await new Promise(setImmediate);
  assert.equal(captures, 0);
  ready.imageFinished('pip', true);
  assert.equal(await saving, 'composite.jpg');

  const timeout = createDualImageReadiness(5);
  timeout.imageFinished('main', true);
  await assert.rejects(composeDualMoment(pair, async (uri) => uri, () => timeout.promise,
    () => assert.fail('unexpected capture')), /timed out/);
  assert.equal(captures, 1);
});

test('an image decode error fails even if the other image has loaded', async () => {
  const readiness = createDualImageReadiness(1000);
  readiness.imageFinished('main', true);
  readiness.imageFinished('pip', false);
  await assert.rejects(readiness.promise, /failed/);
});

test('composition failure propagates and an explicit retry can succeed', async () => {
  const download = async (uri) => uri;
  const wait = async () => {};
  await assert.rejects(composeDualMoment(pair, download, wait, async () => {
    throw new Error('capture failed');
  }), /capture failed/);
  assert.equal(await composeDualMoment(pair, download, wait, async () => 'composite.jpg'), 'composite.jpg');
});

test('single photos, Dual composites and videos have distinct save results', () => {
  assert.equal(getMomentSaveResult('single'), 'savedSingle');
  assert.equal(getMomentSaveResult('dual'), 'savedDual');
  assert.equal(getMomentSaveResult('video'), 'saved');
});
