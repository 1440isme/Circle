const assert = require('node:assert/strict');
const { test } = require('node:test');
const {
  evictMediaHubAfterAccessError,
  findMediaHubPreview,
  isMediaHubDateWithinRange,
  isMediaHubAccessError,
  mediaHubDateBounds,
  matchesMediaHubFileType,
  mediaHubKind,
} = require('../dist/utils/media-hub.js');
const { removeRecalledMedia } = require('../dist/utils/chat-message-actions.js');

test('classifies video and honors explicitly shared files', () => {
  assert.equal(mediaHubKind(null, 'https://example.test/video.MP4?signature=test'), 'video');
  assert.equal(mediaHubKind('photo.png', 'https://example.test/photo.png#asFile=1'), 'file');
  assert.equal(mediaHubKind('photo.avif'), 'image');
  assert.equal(mediaHubKind('logo.svg'), 'image');
});

test('uses a single extension policy for Canva and ordinary document types', () => {
  assert.equal(matchesMediaHubFileType('CANVA', 'PDF', 'Canva export.pdf'), true);
  assert.equal(matchesMediaHubFileType('PDF', 'PDF', 'Canva export.pdf'), true);
  assert.equal(matchesMediaHubFileType('OTHER', 'UNKNOWN', 'Canva export'), false);
  assert.equal(matchesMediaHubFileType('ARCHIVES', 'ZIP'), true);
});

test('shares inclusive calendar-date filtering across the full selected end date', () => {
  const bounds = mediaHubDateBounds('2026-04-01', '2026-04-02');
  assert.ok(bounds.from && bounds.to);
  assert.equal(isMediaHubDateWithinRange(new Date(Date.parse(bounds.from) - 1), '2026-04-01', '2026-04-02'), false);
  assert.equal(isMediaHubDateWithinRange(new Date(bounds.from), '2026-04-01', '2026-04-02'), true);
  assert.equal(isMediaHubDateWithinRange(new Date(Date.parse(bounds.to) - 1), '2026-04-01', '2026-04-02'), true);
  assert.equal(isMediaHubDateWithinRange(new Date(bounds.to), '2026-04-01', '2026-04-02'), false);
});

test('does not resolve a preview after cache recall or loss of access', () => {
  const image = { id: 'selected', messageId: 'original', channelId: 'channel' };
  const items = { media: [image], links: [], files: [] };
  assert.equal(findMediaHubPreview(items.media, image.id), image);
  assert.equal(findMediaHubPreview(removeRecalledMedia(items, image.messageId).media, image.id), undefined);
  assert.equal(findMediaHubPreview(removeRecalledMedia(items, undefined, image.channelId).media, image.id), undefined);
  assert.equal(findMediaHubPreview(items.media, image.id, false), undefined);
});

test('evicts only the affected Circle media cache after 401/403, not for network or server errors', () => {
  const removed = [];
  const cache = { removeQueries: (filters) => removed.push(filters.queryKey) };
  const circleAKey = ['circle-tools', 'circle-a', 'media-hub'];
  const circleBKey = ['circle-tools', 'circle-b', 'media-hub'];

  for (const statusCode of [401, 403]) {
    const error = { statusCode };
    assert.equal(isMediaHubAccessError(error), true);
    evictMediaHubAfterAccessError(cache, circleAKey, error);
  }

  for (const statusCode of [0, 500, 503]) {
    const error = { statusCode };
    assert.equal(isMediaHubAccessError(error), false);
    evictMediaHubAfterAccessError(cache, circleBKey, error);
  }

  assert.deepEqual(removed, [circleAKey, circleAKey]);
});
