const test = require('node:test');
const assert = require('node:assert/strict');
const {
  summarizeCalendarEventRsvps,
  getCalendarRsvpSignature,
  resolveCalendarEventLastAction,
  applyOptimisticCalendarRsvp,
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

test('resolveCalendarEventLastAction prefers liveAction then newest EVENT_RSVP activity', () => {
  const fromActivity = resolveCalendarEventLastAction({
    payload: { action: 'CREATED', creatorName: 'Owner' },
    activity: [
      {
        id: 'a-1',
        actorUserId: 'u-1',
        actorName: 'Alice',
        action: 'EVENT_RSVP',
        detail: { status: 'NO' },
        createdAt: '2026-12-30T01:00:00.000Z',
      },
      {
        id: 'a-2',
        actorUserId: 'u-2',
        actorName: 'Bob',
        action: 'EVENT_RSVP',
        detail: { status: 'YES' },
        createdAt: '2026-12-30T02:00:00.000Z',
      },
    ],
  });
  assert.equal(fromActivity.type, 'RSVP_UPDATED');
  assert.equal(fromActivity.actorName, 'Bob');
  assert.equal(fromActivity.rsvpStatus, 'YES');

  const fromLive = resolveCalendarEventLastAction({
    payload: { action: 'CREATED' },
    liveAction: { type: 'RSVP_UPDATED', actorName: 'Me', actorUserId: 'u-1', rsvpStatus: 'MAYBE' },
    activity: [
      {
        id: 'a-2',
        actorUserId: 'u-2',
        actorName: 'Bob',
        action: 'EVENT_RSVP',
        detail: { status: 'YES' },
        createdAt: '2026-12-30T02:00:00.000Z',
      },
    ],
  });
  assert.equal(fromLive.rsvpStatus, 'MAYBE');
});

test('applyOptimisticCalendarRsvp replaces existing user vote and recalculates counts', () => {
  const next = applyOptimisticCalendarRsvp(
    [
      { userId: 'u-1', status: 'NO', displayName: 'Me' },
      { userId: 'u-2', status: 'MAYBE', displayName: 'Bob' },
    ],
    { userId: 'u-1', status: 'YES', displayName: 'Me' },
  );
  assert.equal(next.yesCount, 1);
  assert.equal(next.maybeCount, 1);
  assert.equal(next.noCount, 0);
  assert.equal(next.userRsvps.length, 2);
});
