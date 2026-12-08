/**
 * Create-poll-then-share orchestration for the web Tools poll form
 * (issue #244, review of PR #254).
 *
 * Creating a poll and posting its `[GROUP_POLL]` card into the Circle
 * chat are two separate mutations. If the share fails after the poll was
 * created, the caller keeps the created poll as "share pending" and the
 * retry path re-sends ONLY the chat card — it never creates a second
 * poll.
 */

export interface PollShareTarget {
  id: string;
  question: string;
  options?: { optionText: string }[] | null;
}

export function buildPollChatShareContent(poll: PollShareTarget): string {
  return `[GROUP_POLL]:${JSON.stringify({
    pollId: poll.id,
    question: poll.question,
    options: (poll.options || []).map((option) => option.optionText),
  })}`;
}

export type CreatePollAndShareResult<T extends PollShareTarget> =
  | { status: 'shared'; poll: T }
  | { status: 'share-pending'; poll: T };

export async function createPollAndShare<T extends PollShareTarget>(deps: {
  createPoll: () => Promise<T>;
  sharePoll: (poll: T) => Promise<void>;
}): Promise<CreatePollAndShareResult<T>> {
  const poll = await deps.createPoll();
  try {
    await deps.sharePoll(poll);
    return { status: 'shared', poll };
  } catch {
    return { status: 'share-pending', poll };
  }
}

export async function retryPollShare<T extends PollShareTarget>(
  poll: T,
  sharePoll: (poll: T) => Promise<void>,
): Promise<void> {
  await sharePoll(poll);
}
