const assert = require('node:assert/strict');
const { test } = require('node:test');
const { sortCollabActivityNewestFirst } = require('../dist/planning/activity-log.js');

const entry = (id, createdAt) => ({ id, action: 'EVENT_RSVP', createdAt });

test('sorts a legacy oldest-first payload to newest-first', () => {
  const legacy = [
    entry('a', '2026-12-01T08:00:00.000Z'),
    entry('b', '2026-12-01T09:00:00.000Z'),
    entry('c', '2026-12-01T10:00:00.000Z'),
  ];
  assert.deepEqual(
    sortCollabActivityNewestFirst(legacy).map((e) => e.id),
    ['c', 'b', 'a'],
  );
});

test('keeps an already newest-first list unchanged in content', () => {
  const sorted = [
    entry('c', '2026-12-01T10:00:00.000Z'),
    entry('b', '2026-12-01T09:00:00.000Z'),
  ];
  assert.deepEqual(
    sortCollabActivityNewestFirst(sorted).map((e) => e.id),
    ['c', 'b'],
  );
});

test('does not mutate the input array and is stable for equal timestamps', () => {
  const input = [
    entry('x', '2026-12-01T09:00:00.000Z'),
    entry('y', '2026-12-01T09:00:00.000Z'),
    entry('z', '2026-12-01T11:00:00.000Z'),
  ];
  const out = sortCollabActivityNewestFirst(input);
  assert.deepEqual(input.map((e) => e.id), ['x', 'y', 'z']);
  assert.deepEqual(out.map((e) => e.id), ['z', 'x', 'y']);
});
