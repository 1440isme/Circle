const assert = require('node:assert/strict');
const test = require('node:test');
const {
  createFailedUploadBatch,
  retryTargetAlbumId,
  shouldShowRetryBar,
} = require('./album-upload-batch.ts');

test('a batch with no failed assets is null', () => {
  assert.equal(createFailedUploadBatch('album-a', []), null);
});

test('retry targets the original album even after switching to another album', () => {
  const batch = createFailedUploadBatch('album-a', [{ uri: 'file://1.jpg' }]);
  // User has since opened album-b; the retry must still go to album-a.
  const selectedAlbumId = 'album-b';
  assert.equal(retryTargetAlbumId(batch), 'album-a');
  assert.notEqual(retryTargetAlbumId(batch), selectedAlbumId);
});

test('retry bar shows only on the album the batch failed on', () => {
  const batch = createFailedUploadBatch('album-a', [{ uri: 'file://1.jpg' }]);
  assert.equal(shouldShowRetryBar(batch, 'album-a'), true);
  assert.equal(shouldShowRetryBar(batch, 'album-b'), false);
  assert.equal(shouldShowRetryBar(batch, null), false);
  assert.equal(shouldShowRetryBar(null, 'album-a'), false);
});

test('the batch snapshots the failed assets', () => {
  const assets = [{ uri: 'file://1.jpg' }];
  const batch = createFailedUploadBatch('album-a', assets);
  assets.push({ uri: 'file://2.jpg' });
  assert.equal(batch.assets.length, 1);
});
