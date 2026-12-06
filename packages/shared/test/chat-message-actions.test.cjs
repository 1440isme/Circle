const assert = require('node:assert/strict');
const { test } = require('node:test');
const {
  hiddenMessagesStorageKey,
  markMessageRecalled,
  parseHiddenItemIds,
  removeRecalledMedia,
} = require('../dist/utils/chat-message-actions.js');

test('uses separate hidden-message keys for each account and keeps legacy keys readable', () => {
  assert.notEqual(hiddenMessagesStorageKey('channel', 'alice'), hiddenMessagesStorageKey('channel', 'bob'));
  assert.equal(hiddenMessagesStorageKey('channel'), 'circle_hidden_messages_channel');
  assert.deepEqual(parseHiddenItemIds('["message",null,42]'), ['message']);
  assert.deepEqual(parseHiddenItemIds('invalid'), []);
});

test('removes every preview derived from the recalled message and preserves album photos', () => {
  const photo = { id: 'album-photo' };
  const unrelated = { messageId: 'unrelated' };
  const recalled = { messageId: 'recalled' };
  assert.deepEqual(removeRecalledMedia({
    media: [photo, recalled],
    links: [recalled, unrelated, recalled],
    files: [recalled],
  }, 'recalled'), {
    media: [photo],
    links: [unrelated],
    files: [],
  });
});

test('clears recalled text and attachment metadata while leaving other messages intact', () => {
  const message = { id: 'target', content: 'attachment', previousContent: 'original', fileUrl: 'file' };
  const other = { id: 'other' };
  const result = markMessageRecalled(message, 'target', '2026-12-04T00:00:00Z');
  assert.equal(result.deletedAt, '2026-12-04T00:00:00Z');
  assert.equal(result.content, null);
  assert.equal(result.previousContent, null);
  assert.equal(result.fileUrl, null);
  assert.equal(markMessageRecalled(other, 'target', result.deletedAt), other);
});
