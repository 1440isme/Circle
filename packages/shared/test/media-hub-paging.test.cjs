const assert = require('node:assert/strict');
const { test } = require('node:test');
const { loadVisibleMediaHubPages } = require('../dist/utils/media-hub.js');

test('loads only one page if it adds a visible item', async () => {
  const requested = [];
  const next = await loadVisibleMediaHubPages('one', async (cursor) => {
    requested.push(cursor);
    return { nextCursor: 'two', addedVisibleItem: true };
  });
  assert.deepEqual(requested, ['one']);
  assert.equal(next, null);
});

test('advances past a page with only locally hidden items', async () => {
  const requested = [];
  const next = await loadVisibleMediaHubPages('one', async (cursor) => {
    requested.push(cursor);
    return { nextCursor: cursor === 'one' ? 'two' : 'three', addedVisibleItem: cursor === 'two' };
  });
  assert.deepEqual(requested, ['one', 'two']);
  assert.equal(next, null);
});

test('caps hidden-page loading and resumes from the unrequested cursor', async () => {
  const requested = [];
  const load = async (cursor) => {
    requested.push(cursor);
    return { nextCursor: String(Number(cursor) + 1), addedVisibleItem: cursor === '5' };
  };
  const manualCursor = await loadVisibleMediaHubPages('1', load);
  assert.equal(manualCursor, '4');
  assert.deepEqual(requested, ['1', '2', '3']);
  assert.equal(await loadVisibleMediaHubPages(manualCursor, load), null);
  assert.deepEqual(requested, ['1', '2', '3', '4', '5']);
});

test('stops on repeated cursors, exhaustion or an aborted page', async () => {
  const requested = [];
  const repeating = await loadVisibleMediaHubPages('same', async (cursor) => {
    requested.push(cursor);
    return { nextCursor: 'same', addedVisibleItem: false };
  });
  assert.equal(repeating, null);
  assert.deepEqual(requested, ['same']);
  assert.equal(await loadVisibleMediaHubPages('last', async () => ({ nextCursor: null, addedVisibleItem: false })), null);
  assert.equal(await loadVisibleMediaHubPages('refused', async () => null), null);
});
