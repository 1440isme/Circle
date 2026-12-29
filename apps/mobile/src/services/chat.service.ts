import { mobileApiRequest } from './api';
import { MessageEntity, ClearChatResult } from '@circle/types';
import { ClearChatInput } from '@circle/shared';

/**
 * Edit a sent text message (CHT-09)
 */
export async function editMessageApi(messageId: string, content: string): Promise<MessageEntity> {
  const res = await mobileApiRequest<MessageEntity>(`/messages/${messageId}`, {
    method: 'PATCH',
    body: JSON.stringify({ content }),
  });
  return res.data;
}

/**
 * Recall a message for everyone in the circle (CHT-10)
 */
export async function recallMessageApi(messageId: string): Promise<MessageEntity> {
  const res = await mobileApiRequest<MessageEntity>(`/messages/${messageId}`, {
    method: 'DELETE',
  });
  return res.data;
}

/**
 * Clear channel chat history (FOR_ME or EVERYONE)
 */
export async function clearChannelHistoryApi(
  channelId: string,
  dto: ClearChatInput,
): Promise<ClearChatResult> {
  const res = await mobileApiRequest<ClearChatResult>(
    `/channels/${channelId}/clear-history`,
    {
      method: 'POST',
      body: JSON.stringify(dto),
    },
  );
  return res.data;
}
