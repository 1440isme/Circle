const test = require('node:test');
const assert = require('node:assert/strict');
const {
  summarizeCalendarEventRsvps,
  getCalendarRsvpSignature,
} = require('../dist/utils/calendar-rsvp');

test('summarizeCalendarEventRsvps filters by occurrenceDate and prefers exact match over legacy row', () => {
  const summary = summarizeCalendarEventRsvps(
    [
      {
        userId: 'u-1',
        status: 'NO',
        occurrenceDate: null,
        updatedAt: '2026-12-30T01:00:00.000Z',
        user: { profile: { displayName: 'Alice', avatarUrl: 'https://cdn/a.png' } },
      },
      {
        userId: 'u-1',
        status: 'YES',
        occurrenceDate: '2026-12-31',
        updatedAt: '2026-12-30T02:00:00.000Z',
        user: { profile: { displayName: 'Alice', avatarUrl: 'https://cdn/a.png' } },
      },
      {
        userId: 'u-2',
        status: 'MAYBE',
        occurrenceDate: '2026-12-31',
        updatedAt: '2026-12-30T02:05:00.000Z',
        displayName: 'Bob',
      },
      {
        userId: 'u-3',
        status: 'NO',
        occurrenceDate: '2027-01-01',
        updatedAt: '2026-12-30T02:10:00.000Z',
        displayName: 'OtherDay',
      },
    ],
    '2026-12-31',
  );

  assert.equal(summary.yesCount, 1);
  assert.equal(summary.maybeCount, 1);
  assert.equal(summary.noCount, 0);
  assert.deepEqual(summary.userRsvps, [
    { userId: 'u-1', status: 'YES', displayName: 'Alice', avatarUrl: 'https://cdn/a.png' },
    { userId: 'u-2', status: 'MAYBE', displayName: 'Bob', avatarUrl: null },
  ]);
});

test('getCalendarRsvpSignature changes when a single member switches RSVP status', () => {
  const before = getCalendarRsvpSignature([
    { userId: 'u-1', occurrenceDate: '2026-12-31', status: 'NO' },
  ]);
  const after = getCalendarRsvpSignature([
    { userId: 'u-1', occurrenceDate: '2026-12-31', status: 'YES' },
  ]);
  assert.notEqual(before, after);
  assert.equal(
    getCalendarRsvpSignature([
      { userId: 'u-2', occurrenceDate: '2026-12-31', status: 'MAYBE' },
      { userId: 'u-1', occurrenceDate: '2026-12-31', status: 'YES' },
    ]),
    getCalendarRsvpSignature([
      { userId: 'u-1', occurrenceDate: '2026-12-31', status: 'YES' },
      { userId: 'u-2', occurrenceDate: '2026-12-31', status: 'MAYBE' },
    ]),
  );
});
