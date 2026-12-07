import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  UseGuards,
  Headers,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ChatService } from './chat.service';
import { fetchLinkPreview } from './link-preview.util';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthUserData } from '@circle/types';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import {
  createChatSchemas,
  SendMessageInput,
  EditMessageInput,
  SearchMessagesInput,
  ReactMessageInput,
  MessagePaginationInput,
  ClearChatInput,
  resolveLocale,
} from '@circle/shared';

@Controller()
@UseGuards(JwtAuthGuard)
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  /**
   * GET /api/v1/channels/:channelId/messages — Cursor-based message pagination
   */
  @Get('channels/:channelId/messages')
  @HttpCode(HttpStatus.OK)
  async getChannelMessages(
    @CurrentUser() user: AuthUserData,
    @Param('channelId') channelId: string,
    @Query(new ZodValidationPipe((locale) => createChatSchemas(locale).messagePaginationSchema))
    query: MessagePaginationInput,
    @Headers('x-circle-locale') circleLocale?: string,
    @Headers('accept-language') acceptLanguage?: string,
  ) {
    const locale = resolveLocale(circleLocale, acceptLanguage);
    return this.chatService.getChannelMessages(user.id, channelId, query, locale);
  }

  /**
   * POST /api/v1/channels/:channelId/messages — Send a new message
   */
  @Post('channels/:channelId/messages')
  @HttpCode(HttpStatus.CREATED)
  async sendMessage(
    @CurrentUser() user: AuthUserData,
    @Param('channelId') channelId: string,
    @Body(new ZodValidationPipe((locale) => createChatSchemas(locale).sendMessageSchema))
    dto: SendMessageInput,
    @Headers('x-circle-locale') circleLocale?: string,
    @Headers('accept-language') acceptLanguage?: string,
  ) {
    const locale = resolveLocale(circleLocale, acceptLanguage);
    return this.chatService.sendMessage(user.id, channelId, dto, locale);
  }

  /**
   * GET /api/v1/channels/:channelId/pins — Get all pinned messages in a channel
   */
  @Get('channels/:channelId/pins')
  @HttpCode(HttpStatus.OK)
  async getPinnedMessages(
    @CurrentUser() user: AuthUserData,
    @Param('channelId') channelId: string,
    @Headers('x-circle-locale') circleLocale?: string,
    @Headers('accept-language') acceptLanguage?: string,
  ) {
    const locale = resolveLocale(circleLocale, acceptLanguage);
    return this.chatService.getPinnedMessages(user.id, channelId, locale);
  }

  /**
   * POST /api/v1/messages/:messageId/reactions — Toggle emoji reaction
   */
  @Post('messages/:messageId/reactions')
  @HttpCode(HttpStatus.OK)
  async reactToMessage(
    @CurrentUser() user: AuthUserData,
    @Param('messageId') messageId: string,
    @Body(new ZodValidationPipe((locale) => createChatSchemas(locale).reactMessageSchema))
    dto: ReactMessageInput,
    @Headers('x-circle-locale') circleLocale?: string,
    @Headers('accept-language') acceptLanguage?: string,
  ) {
    const locale = resolveLocale(circleLocale, acceptLanguage);
    return this.chatService.reactToMessage(user.id, messageId, dto, locale);
  }

  /**
   * POST /api/v1/messages/:messageId/pin — Pin a message (UC13)
   */
  @Post('messages/:messageId/pin')
  @HttpCode(HttpStatus.OK)
  async pinMessage(
    @CurrentUser() user: AuthUserData,
    @Param('messageId') messageId: string,
    @Headers('x-circle-locale') circleLocale?: string,
    @Headers('accept-language') acceptLanguage?: string,
  ) {
    const locale = resolveLocale(circleLocale, acceptLanguage);
    return this.chatService.pinMessage(user.id, messageId, locale);
  }

  /**
   * DELETE /api/v1/messages/:messageId/pin — Unpin a message (UC13)
   */
  @Delete('messages/:messageId/pin')
  @HttpCode(HttpStatus.OK)
  async unpinMessage(
    @CurrentUser() user: AuthUserData,
    @Param('messageId') messageId: string,
    @Headers('x-circle-locale') circleLocale?: string,
    @Headers('accept-language') acceptLanguage?: string,
  ) {
    const locale = resolveLocale(circleLocale, acceptLanguage);
    return this.chatService.unpinMessage(user.id, messageId, locale);
  }

  /**
   * POST /api/v1/messages/:messageId/read — Mark message as read
   */
  @Post('messages/:messageId/read')
  @HttpCode(HttpStatus.OK)
  async markMessageAsRead(
    @CurrentUser() user: AuthUserData,
    @Param('messageId') messageId: string,
    @Headers('x-circle-locale') circleLocale?: string,
    @Headers('accept-language') acceptLanguage?: string,
  ) {
    const locale = resolveLocale(circleLocale, acceptLanguage);
    return this.chatService.markMessageAsRead(user.id, messageId, locale);
  }

  /**
   * PATCH /api/v1/messages/:messageId — Edit message (CHT-09)
   */
  @Patch('messages/:messageId')
  @HttpCode(HttpStatus.OK)
  async editMessage(
    @CurrentUser() user: AuthUserData,
    @Param('messageId') messageId: string,
    @Body(new ZodValidationPipe((locale) => createChatSchemas(locale).editMessageSchema))
    dto: EditMessageInput,
    @Headers('x-circle-locale') circleLocale?: string,
    @Headers('accept-language') acceptLanguage?: string,
  ) {
    const locale = resolveLocale(circleLocale, acceptLanguage);
    return this.chatService.editMessage(user.id, messageId, dto, locale);
  }

  /**
   * DELETE /api/v1/messages/:messageId — Recall message (CHT-10)
   */
  @Delete('messages/:messageId')
  @HttpCode(HttpStatus.OK)
  async recallMessage(
    @CurrentUser() user: AuthUserData,
    @Param('messageId') messageId: string,
    @Headers('x-circle-locale') circleLocale?: string,
    @Headers('accept-language') acceptLanguage?: string,
  ) {
    const locale = resolveLocale(circleLocale, acceptLanguage);
    return this.chatService.recallMessage(user.id, messageId, locale);
  }

  /**
   * GET /api/v1/channels/:channelId/messages/search — Search messages (CHT-17)
   */
  @Get('channels/:channelId/messages/search')
  @HttpCode(HttpStatus.OK)
  async searchMessages(
    @CurrentUser() user: AuthUserData,
    @Param('channelId') channelId: string,
    @Query(new ZodValidationPipe((locale) => createChatSchemas(locale).searchMessagesSchema))
    dto: SearchMessagesInput & { cursor?: string },
    @Headers('x-circle-locale') circleLocale?: string,
    @Headers('accept-language') acceptLanguage?: string,
  ) {
    const locale = resolveLocale(circleLocale, acceptLanguage);
    return this.chatService.searchMessages(user.id, channelId, dto, locale);
  }

  /**
   * POST /api/v1/channels/:channelId/clear-history — Clear chat history (FOR_ME or EVERYONE)
   */
  @Post('channels/:channelId/clear-history')
  @HttpCode(HttpStatus.OK)
  async clearChannelHistory(
    @CurrentUser() user: AuthUserData,
    @Param('channelId') channelId: string,
    @Body(new ZodValidationPipe((locale) => createChatSchemas(locale).clearChatSchema))
    dto: ClearChatInput,
    @Headers('x-circle-locale') circleLocale?: string,
    @Headers('accept-language') acceptLanguage?: string,
  ) {
    const locale = resolveLocale(circleLocale, acceptLanguage);
    return this.chatService.clearChannelHistory(user.id, channelId, dto, locale);
  }

  /**
   * GET /api/v1/chat/link-preview — Fetch safe OpenGraph preview for a URL in chat
   */
  @Get('chat/link-preview')
  @HttpCode(HttpStatus.OK)
  async getLinkPreview(@Query('url') url?: string) {
    const data = url ? await fetchLinkPreview(url) : null;
    return {
      success: true,
      statusCode: HttpStatus.OK,
      message: 'OK',
      data,
      timestamp: new Date().toISOString(),
    };
  }
}
