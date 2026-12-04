const assert = require('node:assert/strict');
const { test } = require('node:test');
const { getCurrentMomentStreak } = require('../dist/utils/moment.js');

test('returns zero days when today has no Moment', () => {
  const postedDays = new Set(['2026-12-01', '2026-12-02']);
  assert.deepEqual([...getCurrentMomentStreak(postedDays, '2026-12-03')], []);
});

test('ignores a longer streak separated from today by a gap', () => {
  const postedDays = new Set(['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-05']);
  assert.deepEqual([...getCurrentMomentStreak(postedDays, '2026-12-05')], ['2026-12-05']);
});

test('counts consecutive days across a month boundary', () => {
  const postedDays = new Set(['2026-11-29', '2026-11-30', '2026-12-01']);
  assert.deepEqual(
    [...getCurrentMomentStreak(postedDays, '2026-12-01')],
    ['2026-12-01', '2026-11-30', '2026-11-29'],
  );
});
