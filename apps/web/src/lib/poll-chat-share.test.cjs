const assert = require('node:assert/strict');
const test = require('node:test');
const {
  buildPollChatShareContent,
  createPollAndShare,
  retryPollShare,
} = require('./poll-chat-share.ts');

const poll = {
  id: 'poll-1',
  question: 'Trưa nay ăn gì?',
  options: [{ optionText: 'Cơm' }, { optionText: 'Phở' }],
};

test('builds the GROUP_POLL chat payload from the created poll', () => {
  const content = buildPollChatShareContent(poll);
  assert.ok(content.startsWith('[GROUP_POLL]:'));
  assert.deepEqual(JSON.parse(content.slice('[GROUP_POLL]:'.length)), {
    pollId: 'poll-1',
    question: 'Trưa nay ăn gì?',
    options: ['Cơm', 'Phở'],
  });
});

test('create succeeds but share fails -> share-pending, poll created exactly once', async () => {
  let createCalls = 0;
  let shareCalls = 0;
  const result = await createPollAndShare({
    createPoll: async () => {
      createCalls += 1;
      return poll;
    },
    sharePoll: async () => {
      shareCalls += 1;
      throw new Error('network down');
    },
  });
  assert.equal(result.status, 'share-pending');
  assert.equal(result.poll.id, 'poll-1');
  assert.equal(createCalls, 1);
  assert.equal(shareCalls, 1);
});

test('retry after a failed share re-sends only the card, never recreates the poll', async () => {
  let createCalls = 0;
  let shareCalls = 0;
  const sharePoll = async () => {
    shareCalls += 1;
    if (shareCalls === 1) throw new Error('network down');
  };
  const result = await createPollAndShare({
    createPoll: async () => {
      createCalls += 1;
      return poll;
    },
    sharePoll,
  });
  assert.equal(result.status, 'share-pending');
  await retryPollShare(result.poll, sharePoll);
  assert.equal(createCalls, 1);
  assert.equal(shareCalls, 2);
});

test('create and share both succeed -> shared', async () => {
  const result = await createPollAndShare({
    createPoll: async () => poll,
    sharePoll: async () => {},
  });
  assert.equal(result.status, 'shared');
});

test('create failure propagates and share is never attempted', async () => {
  let shareCalls = 0;
  await assert.rejects(
    createPollAndShare({
      createPoll: async () => {
        throw new Error('validation');
      },
      sharePoll: async () => {
        shareCalls += 1;
      },
    }),
    /validation/,
  );
  assert.equal(shareCalls, 0);
});
