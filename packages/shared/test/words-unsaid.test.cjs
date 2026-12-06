const assert = require('node:assert/strict');
const { test } = require('node:test');
const { updateWordsUnsaidPages } = require('../dist/utils/words-unsaid');

test('inserts a created note once without changing pagination boundaries', () => {
  const data = {
    pages: [
      { items: [{ id: 'previous' }], nextCursor: 'previous' },
      { items: [{ id: 'older' }], nextCursor: null },
    ],
    pageParams: ['', 'previous'],
  };
  const created = { id: 'new' };
  const updated = updateWordsUnsaidPages(data, { created });

  assert.deepEqual(updated.pages[0].items.map(({ id }) => id), ['new', 'previous']);
  assert.equal(updated.pages[0].nextCursor, data.pages[0].nextCursor);
  assert.equal(updated.pages[1], data.pages[1]);
  assert.equal(updated.pageParams, data.pageParams);
  assert.equal(updateWordsUnsaidPages(updated, { created }), updated);
});

test('removes a deleted note while keeping the cursor usable even if its page is empty', () => {
  const data = {
    pages: [
      { items: [{ id: 'newer' }], nextCursor: 'newer' },
      { items: [{ id: 'deleted' }], nextCursor: 'deleted' },
    ],
    pageParams: ['', 'newer'],
  };
  const updated = updateWordsUnsaidPages(data, { removedId: 'deleted' });

  assert.equal(updated.pages[0], data.pages[0]);
  assert.deepEqual(updated.pages[1], { items: [], nextCursor: 'deleted' });
  assert.equal(updated.pageParams, data.pageParams);
  assert.equal(updateWordsUnsaidPages(undefined, { removedId: 'deleted' }), undefined);
});
