import {
  BadRequestException,
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  HttpCode,
  HttpStatus,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { CircleToolsService } from './circle-tools.service';
import { EtagInterceptor } from '../../common/interceptors/etag.interceptor';
import {
  CreateSharedAlbumDto,
  UpdateSharedAlbumDto,
  AddPhotosDto,
  CreateWheelDto,
  UpdateWheelDto,
  CreateWheelFolderDto,
  UpdateWheelFolderDto,
  ShareWheelResultsDto,
  LiveSpinWheelDto,
  UpdateLiveWheelSettingsDto,
  CreateAnonymousPostDto,
  ReactAnonymousPostDto,
  CreateCalendarEventDto,
  UpdateCalendarEventDto,
  RespondEventRsvpDto,
  CreatePlanningSheetDto,
  UpdatePlanningSheetDto,
  AddSheetColumnDto,
  UpdateSheetColumnDto,
  ReorderSheetColumnsDto,
  AddSheetRowDto,
  UpdateSheetCellDto,
  SharePlanningSheetDto,
  StartLiveLocationDto,
  UpdateLiveLocationDto,
  SetMeetingPointDto,
  CreatePollDto,
  UpdatePollDto,
  VotePollDto,
  AddPollOptionDto,
} from './dto/circle-tools.dto';
import { MEDIA_HUB_FILE_TYPES } from '@circle/shared';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { ApiResponse, LiveWheelSession, MediaHubPage, MediaHubQuery, MediaHubResponse } from '@circle/types';

@Controller('circles/:circleId')
@UseGuards(JwtAuthGuard)
export class CircleToolsController {
  constructor(private readonly toolsService: CircleToolsService) {}

  // ===========================================================================
  // 1. SHARED ALBUM & MEDIA HUB (UC14)
  // ===========================================================================

  @Get('media-hub')
  @UseInterceptors(EtagInterceptor)
  async getMediaHub(
    @Param('circleId') circleId: string,
    @CurrentUser('id') userId: string,
    @Query() raw: Record<string, unknown>,
  ): Promise<ApiResponse<MediaHubResponse | MediaHubPage>> {
    function param(name: string, max: number) {
      const value = raw[name];
      if (value === undefined) return undefined;
      if (typeof value !== 'string' || value.length > max) throw new BadRequestException('Invalid media hub query');
      return value.trim() || undefined;
    }

    const tab = param('tab', 5);
    const q = param('q', 200);
    const senderId = param('senderId', 100);
    const from = param('from', 24);
    const to = param('to', 24);
    const fileType = param('fileType', 12);
    const encodedCursor = param('cursor', 256);
    const invalidDate = (value: string | undefined) => {
      if (!value) return false;
      if (!Number.isFinite(Date.parse(value))) return true;
      const iso = new Date(value).toISOString();
      return value.length === 10 ? iso.slice(0, 10) !== value : iso !== value;
    };
    if ((tab && tab !== 'media' && tab !== 'files' && tab !== 'links') || invalidDate(from) || invalidDate(to)
      || (from && to && Date.parse(from) > Date.parse(to)) || (fileType && !MEDIA_HUB_FILE_TYPES.some((type) => type === fileType))) {
      throw new BadRequestException('Invalid media hub query');
    }

    let cursor: { sentAt: number; id: string; linkIndex: number } | undefined;
    if (encodedCursor) {
      try {
        cursor = JSON.parse(Buffer.from(encodedCursor, 'base64url').toString('utf8'));
        if (!cursor || !Number.isSafeInteger(cursor.sentAt) || !Number.isFinite(new Date(cursor.sentAt).getTime())
          || typeof cursor.id !== 'string' || !/^[\w-]{1,100}$/.test(cursor.id)
          || !Number.isSafeInteger(cursor.linkIndex) || cursor.linkIndex < -1) throw new Error();
      } catch {
        throw new BadRequestException('Invalid media hub cursor');
      }
    }

    const query: MediaHubQuery | undefined = tab === 'media' || tab === 'links' || tab === 'files'
      ? { tab, q, senderId, from, to, fileType } : undefined;
    const data = query ? await this.toolsService.getMediaHub(circleId, userId, query, cursor)
      : await this.toolsService.getMediaHub(circleId, userId);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Get('albums')
  @UseInterceptors(EtagInterceptor)
  async getAlbums(
    @Param('circleId') circleId: string,
    @CurrentUser('id') userId: string,
  ): Promise<ApiResponse<any>> {
    const data = await this.toolsService.getAlbums(circleId, userId);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Get('albums/:albumId')
  @UseInterceptors(EtagInterceptor)
  async getAlbumById(
    @Param('circleId') circleId: string,
    @Param('albumId') albumId: string,
    @CurrentUser('id') userId: string,
  ): Promise<ApiResponse<any>> {
    const data = await this.toolsService.getAlbumById(circleId, albumId, userId);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Post('albums')
  @HttpCode(HttpStatus.CREATED)
  async createAlbum(
    @Param('circleId') circleId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: CreateSharedAlbumDto,
  ): Promise<ApiResponse<any>> {
    const data = await this.toolsService.createAlbum(circleId, userId, dto);
    return {
      success: true,
      statusCode: HttpStatus.CREATED,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Put('albums/:albumId')
  async updateAlbum(
    @Param('circleId') circleId: string,
    @Param('albumId') albumId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: UpdateSharedAlbumDto,
  ): Promise<ApiResponse<any>> {
    const data = await this.toolsService.updateAlbum(circleId, albumId, userId, dto);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Delete('albums/:albumId')
  async deleteAlbum(
    @Param('circleId') circleId: string,
    @Param('albumId') albumId: string,
    @CurrentUser('id') userId: string,
  ): Promise<ApiResponse<any>> {
    const data = await this.toolsService.deleteAlbum(circleId, albumId, userId);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Post('albums/:albumId/photos')
  @HttpCode(HttpStatus.CREATED)
  async addPhotos(
    @Param('circleId') circleId: string,
    @Param('albumId') albumId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: AddPhotosDto,
  ): Promise<ApiResponse<any>> {
    const data = await this.toolsService.addPhotos(circleId, albumId, userId, dto);
    return {
      success: true,
      statusCode: HttpStatus.CREATED,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Delete('photos/:photoId')
  async deletePhoto(
    @Param('circleId') circleId: string,
    @Param('photoId') photoId: string,
    @CurrentUser('id') userId: string,
  ): Promise<ApiResponse<any>> {
    const data = await this.toolsService.deletePhoto(circleId, photoId, userId);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  // ===========================================================================
  // 2. DECISION WHEEL (UC16)
  // ===========================================================================

  @Get('wheels/folders')
  @UseInterceptors(EtagInterceptor)
  async getWheelFolders(
    @Param('circleId') circleId: string,
    @CurrentUser('id') userId: string,
  ): Promise<ApiResponse<any>> {
    const data = await this.toolsService.getWheelFolders(circleId, userId);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Post('wheels/folders')
  @HttpCode(HttpStatus.CREATED)
  async createWheelFolder(
    @Param('circleId') circleId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: CreateWheelFolderDto,
  ): Promise<ApiResponse<any>> {
    const data = await this.toolsService.createWheelFolder(circleId, userId, dto);
    return {
      success: true,
      statusCode: HttpStatus.CREATED,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Post('wheels/folders/:folderId/restore')
  @HttpCode(HttpStatus.OK)
  async restoreWheelFolder(
    @Param('circleId') circleId: string,
    @Param('folderId') folderId: string,
    @CurrentUser('id') userId: string,
  ): Promise<ApiResponse<any>> {
    const data = await this.toolsService.restoreWheelFolder(circleId, folderId, userId);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Put('wheels/folders/:folderId')
  async updateWheelFolder(
    @Param('circleId') circleId: string,
    @Param('folderId') folderId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: UpdateWheelFolderDto,
  ): Promise<ApiResponse<any>> {
    const data = await this.toolsService.updateWheelFolder(circleId, folderId, userId, dto);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Delete('wheels/folders/:folderId')
  async deleteWheelFolder(
    @Param('circleId') circleId: string,
    @Param('folderId') folderId: string,
    @CurrentUser('id') userId: string,
  ): Promise<ApiResponse<any>> {
    const data = await this.toolsService.deleteWheelFolder(circleId, folderId, userId);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Get('wheels')
  @UseInterceptors(EtagInterceptor)
  async getWheels(
    @Param('circleId') circleId: string,
    @CurrentUser('id') userId: string,
  ): Promise<ApiResponse<any>> {
    const data = await this.toolsService.getWheels(circleId, userId);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Post('wheels')
  @HttpCode(HttpStatus.CREATED)
  async createWheel(
    @Param('circleId') circleId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: CreateWheelDto,
  ): Promise<ApiResponse<any>> {
    const data = await this.toolsService.createWheel(circleId, userId, dto);
    return {
      success: true,
      statusCode: HttpStatus.CREATED,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Post('wheels/spin-all')
  @HttpCode(HttpStatus.OK)
  async spinAllWheels(
    @Param('circleId') circleId: string,
    @CurrentUser('id') userId: string,
  ): Promise<ApiResponse<any>> {
    const data = await this.toolsService.spinAllWheels(circleId, userId);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Post('wheels/:wheelId/spin')
  @HttpCode(HttpStatus.OK)
  async spinWheel(
    @Param('circleId') circleId: string,
    @Param('wheelId') wheelId: string,
    @CurrentUser('id') userId: string,
  ): Promise<ApiResponse<any>> {
    const data = await this.toolsService.spinWheel(circleId, wheelId, userId);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Put('wheels/:wheelId')
  async updateWheel(
    @Param('circleId') circleId: string,
    @Param('wheelId') wheelId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: UpdateWheelDto,
  ): Promise<ApiResponse<any>> {
    const data = await this.toolsService.updateWheel(circleId, wheelId, userId, dto);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }


  @Delete('wheels')
  async deleteAllWheels(
    @Param('circleId') circleId: string,
    @CurrentUser('id') userId: string,
    @Query('title') defaultTitle?: string,
  ): Promise<ApiResponse<any>> {
    const data = await this.toolsService.deleteAllWheels(circleId, userId, defaultTitle);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Delete('wheels/:wheelId')
  async deleteWheel(
    @Param('circleId') circleId: string,
    @Param('wheelId') wheelId: string,
    @CurrentUser('id') userId: string,
  ): Promise<ApiResponse<any>> {
    const data = await this.toolsService.deleteWheel(circleId, wheelId, userId);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Post('wheels/share-results')
  async shareWheelResultsToChat(
    @Param('circleId') circleId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: ShareWheelResultsDto,
  ): Promise<ApiResponse<any>> {
    const data = await this.toolsService.shareWheelResultsToChat(circleId, userId, dto.results);
    return {
      success: true,
      statusCode: HttpStatus.CREATED,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Post('wheels/live-stage')
  async createLiveWheelStage(
    @Param('circleId') circleId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: { channelId?: string },
  ): Promise<ApiResponse<LiveWheelSession>> {
    const data = await this.toolsService.createLiveWheelStage(circleId, userId, dto?.channelId);
    return {
      success: true,
      statusCode: HttpStatus.CREATED,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Post('wheels/live-join')
  async joinLiveWheel(
    @Param('circleId') circleId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: { sessionId?: string },
  ): Promise<ApiResponse<LiveWheelSession | null>> {
    const data = await this.toolsService.joinLiveWheel(circleId, userId, dto?.sessionId);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Post('wheels/live-spin')
  async liveSpinWheel(
    @Param('circleId') circleId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: LiveSpinWheelDto,
  ): Promise<ApiResponse<LiveWheelSession>> {
    const data = await this.toolsService.liveSpinWheel(circleId, userId, dto);
    return {
      success: true,
      statusCode: HttpStatus.CREATED,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Post('wheels/live-remove-result')
  async liveRemoveResult(
    @Param('circleId') circleId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: { wheelId?: string; optionLabel?: string; removeAll?: boolean },
  ): Promise<ApiResponse<LiveWheelSession>> {
    const data = await this.toolsService.liveRemoveResult(circleId, userId, dto);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Post('wheels/live-clear-results')
  @HttpCode(HttpStatus.OK)
  async liveClearResults(
    @Param('circleId') circleId: string,
    @CurrentUser('id') userId: string,
  ): Promise<ApiResponse<LiveWheelSession>> {
    const data = await this.toolsService.liveClearResults(circleId, userId);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Patch('wheels/live-settings')
  @HttpCode(HttpStatus.OK)
  async updateLiveWheelSettings(
    @Param('circleId') circleId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: UpdateLiveWheelSettingsDto,
  ): Promise<ApiResponse<LiveWheelSession>> {
    const data = await this.toolsService.updateLiveWheelSettings(circleId, userId, dto);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Post('wheels/live-close')
  @HttpCode(HttpStatus.OK)
  async closeLiveWheel(
    @Param('circleId') circleId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: { results?: { wheelTitle: string; winner: string }[] },
  ): Promise<ApiResponse<{ success: boolean }>> {
    const data = await this.toolsService.closeLiveWheelStage(circleId, userId, dto?.results);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Post('wheels/live-leave')
  @HttpCode(HttpStatus.OK)
  async leaveLiveWheel(
    @Param('circleId') circleId: string,
    @CurrentUser('id') userId: string,
  ): Promise<ApiResponse<{ success: boolean }>> {
    const data = await this.toolsService.leaveLiveWheelStage(circleId, userId);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Post('wheels/live-dismiss-celebration')
  @HttpCode(HttpStatus.OK)
  async dismissLiveWheelCelebration(
    @Param('circleId') circleId: string,
    @CurrentUser('id') userId: string,
  ): Promise<ApiResponse<{ success: boolean }>> {
    const data = await this.toolsService.dismissLiveCelebration(circleId, userId);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Get('wheels/live-active')
  async getActiveLiveWheel(
    @Param('circleId') circleId: string,
    @CurrentUser('id') userId: string,
  ): Promise<ApiResponse<LiveWheelSession | null>> {
    const data = await this.toolsService.getActiveLiveWheel(circleId, userId);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  // ===========================================================================
  // 3. ANONYMOUS POST / WORDS UNSAID (UC21)
  // ===========================================================================

  @Get('anonymous-posts/page')
  @UseInterceptors(EtagInterceptor)
  async getAnonymousPostsPage(
    @Param('circleId') circleId: string,
    @CurrentUser('id') userId: string,
    @Query('cursor') cursor?: unknown,
  ) {
    if (cursor !== undefined && (typeof cursor !== 'string' || cursor.length > 150)) {
      throw new BadRequestException('Invalid anonymous post cursor');
    }
    const data = await this.toolsService.getAnonymousPostsPage(circleId, userId, cursor);
    return { success: true, statusCode: HttpStatus.OK, data, timestamp: new Date().toISOString() };
  }

  @Get('anonymous-posts')
  @UseInterceptors(EtagInterceptor)
  async getAnonymousPosts(
    @Param('circleId') circleId: string,
    @CurrentUser('id') userId: string,
    @Query('postId') postId?: unknown,
  ): Promise<ApiResponse<any>> {
    if (postId !== undefined && (typeof postId !== 'string' || !postId || postId.length > 100)) {
      throw new BadRequestException('Invalid anonymous post ID');
    }
    const data = await this.toolsService.getAnonymousPosts(circleId, userId, postId);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Post('anonymous-posts')
  @HttpCode(HttpStatus.CREATED)
  async createAnonymousPost(
    @Param('circleId') circleId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: CreateAnonymousPostDto,
  ): Promise<ApiResponse<any>> {
    const data = await this.toolsService.createAnonymousPost(circleId, userId, dto);
    return {
      success: true,
      statusCode: HttpStatus.CREATED,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Post('anonymous-posts/:postId/react')
  @HttpCode(HttpStatus.OK)
  async reactAnonymousPost(
    @Param('circleId') circleId: string,
    @Param('postId') postId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: ReactAnonymousPostDto,
  ): Promise<ApiResponse<any>> {
    const data = await this.toolsService.toggleAnonymousPostReaction(
      circleId,
      postId,
      userId,
      dto.emoji,
    );
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Delete('anonymous-posts/:postId')
  async deleteAnonymousPost(
    @Param('circleId') circleId: string,
    @Param('postId') postId: string,
    @CurrentUser('id') userId: string,
  ): Promise<ApiResponse<any>> {
    const data = await this.toolsService.deleteAnonymousPost(circleId, postId, userId);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  // ===========================================================================
  // 4. GROUP CALENDAR & REMINDERS (UC17)
  // ===========================================================================

  @Get('calendar-events/upcoming')
  @UseInterceptors(EtagInterceptor)
  async getUpcomingCalendarEvents(
    @Param('circleId') circleId: string,
    @CurrentUser('id') userId: string,
    @Query('limit') limit?: string,
  ): Promise<ApiResponse<any>> {
    const data = await this.toolsService.getUpcomingCalendarEvents(
      circleId,
      userId,
      limit ? Number.parseInt(limit, 10) : 20,
    );
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Get('calendar-events')
  @UseInterceptors(EtagInterceptor)
  async getCalendarEvents(
    @Param('circleId') circleId: string,
    @CurrentUser('id') userId: string,
    @Query('month') month?: string,
    @Query('year') year?: string,
  ): Promise<ApiResponse<any>> {
    const monthNum = month ? Number.parseInt(month, 10) : undefined;
    const yearNum = year ? Number.parseInt(year, 10) : undefined;
    const data = await this.toolsService.getCalendarEvents(circleId, userId, monthNum, yearNum);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Get('calendar-events/:eventId')
  @UseInterceptors(EtagInterceptor)
  async getCalendarEventById(
    @Param('circleId') circleId: string,
    @Param('eventId') eventId: string,
    @CurrentUser('id') userId: string,
  ): Promise<ApiResponse<any>> {
    const data = await this.toolsService.getCalendarEventById(circleId, eventId, userId);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Post('calendar-events')
  @HttpCode(HttpStatus.CREATED)
  async createCalendarEvent(
    @Param('circleId') circleId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: CreateCalendarEventDto,
  ): Promise<ApiResponse<any>> {
    const data = await this.toolsService.createCalendarEvent(circleId, userId, dto);
    return {
      success: true,
      statusCode: HttpStatus.CREATED,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Put('calendar-events/:eventId')
  async updateCalendarEvent(
    @Param('circleId') circleId: string,
    @Param('eventId') eventId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: UpdateCalendarEventDto,
  ): Promise<ApiResponse<any>> {
    const data = await this.toolsService.updateCalendarEvent(circleId, eventId, userId, dto);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Put('calendar-events/:eventId/cancel')
  async cancelCalendarEvent(
    @Param('circleId') circleId: string,
    @Param('eventId') eventId: string,
    @CurrentUser('id') userId: string,
  ): Promise<ApiResponse<any>> {
    const data = await this.toolsService.cancelCalendarEvent(circleId, eventId, userId);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Delete('calendar-events/:eventId')
  async deleteCalendarEvent(
    @Param('circleId') circleId: string,
    @Param('eventId') eventId: string,
    @CurrentUser('id') userId: string,
  ): Promise<ApiResponse<any>> {
    const data = await this.toolsService.deleteCalendarEvent(circleId, eventId, userId);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }
  @Post('calendar-events/:eventId/share-to-chat')
  @HttpCode(HttpStatus.OK)
  async shareCalendarEventToChat(
    @Param('circleId') circleId: string,
    @Param('eventId') eventId: string,
    @CurrentUser('id') userId: string,
  ): Promise<ApiResponse<any>> {
    const data = await this.toolsService.shareCalendarEventToChat(circleId, eventId, userId);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }
  @Put('calendar-events/:eventId/rsvp')
  async respondEventRsvp(
    @Param('circleId') circleId: string,
    @Param('eventId') eventId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: RespondEventRsvpDto,
  ): Promise<ApiResponse<any>> {
    const data = await this.toolsService.respondEventRsvp(circleId, eventId, userId, dto);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  // ===========================================================================
  // 5. COLLABORATIVE PLANNING SHEET (UC18)
  // ===========================================================================

  @Get('planning-sheets')
  @UseInterceptors(EtagInterceptor)
  async getPlanningSheets(
    @Param('circleId') circleId: string,
    @CurrentUser('id') userId: string,
  ): Promise<ApiResponse<any>> {
    const data = await this.toolsService.getPlanningSheets(circleId, userId);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Get('planning-sheets/:sheetId')
  @UseInterceptors(EtagInterceptor)
  async getPlanningSheetById(
    @Param('circleId') circleId: string,
    @Param('sheetId') sheetId: string,
    @CurrentUser('id') userId: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ): Promise<ApiResponse<any>> {
    const parsedLimit = limit ? Number.parseInt(limit, 10) : undefined;
    const parsedOffset = offset ? Number.parseInt(offset, 10) : undefined;
    const pagination = Number.isFinite(parsedLimit) || Number.isFinite(parsedOffset)
      ? {
          limit: Number.isFinite(parsedLimit) ? parsedLimit : undefined,
          offset: Number.isFinite(parsedOffset) ? parsedOffset : undefined,
        }
      : undefined;
    const data = await this.toolsService.getPlanningSheetById(circleId, sheetId, userId, pagination);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Post('planning-sheets')
  @HttpCode(HttpStatus.CREATED)
  async createPlanningSheet(
    @Param('circleId') circleId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: CreatePlanningSheetDto,
  ): Promise<ApiResponse<any>> {
    const data = await this.toolsService.createPlanningSheet(circleId, userId, dto);
    return {
      success: true,
      statusCode: HttpStatus.CREATED,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Patch('planning-sheets/:sheetId')
  async updatePlanningSheet(
    @Param('circleId') circleId: string,
    @Param('sheetId') sheetId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: UpdatePlanningSheetDto,
  ): Promise<ApiResponse<any>> {
    const data = await this.toolsService.updatePlanningSheet(circleId, sheetId, userId, dto);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Post('planning-sheets/:sheetId/columns')
  async addSheetColumn(
    @Param('circleId') circleId: string,
    @Param('sheetId') sheetId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: AddSheetColumnDto,
  ): Promise<ApiResponse<any>> {
    const data = await this.toolsService.addSheetColumn(circleId, sheetId, userId, dto);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  // Declared before columns/:columnId so "reorder" is not captured as a column id.
  @Patch('planning-sheets/:sheetId/columns/reorder')
  async reorderSheetColumns(
    @Param('circleId') circleId: string,
    @Param('sheetId') sheetId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: ReorderSheetColumnsDto,
  ): Promise<ApiResponse<any>> {
    const data = await this.toolsService.reorderSheetColumns(circleId, sheetId, userId, dto);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Patch('planning-sheets/:sheetId/columns/:columnId')
  async updateSheetColumn(
    @Param('circleId') circleId: string,
    @Param('sheetId') sheetId: string,
    @Param('columnId') columnId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: UpdateSheetColumnDto,
  ): Promise<ApiResponse<any>> {
    const data = await this.toolsService.updateSheetColumn(circleId, sheetId, columnId, userId, dto);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Delete('planning-sheets/:sheetId/columns/:columnId')
  async deleteSheetColumn(
    @Param('circleId') circleId: string,
    @Param('sheetId') sheetId: string,
    @Param('columnId') columnId: string,
    @CurrentUser('id') userId: string,
  ): Promise<ApiResponse<any>> {
    const data = await this.toolsService.deleteSheetColumn(circleId, sheetId, columnId, userId);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Post('planning-sheets/:sheetId/rows')
  async addSheetRow(
    @Param('circleId') circleId: string,
    @Param('sheetId') sheetId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: AddSheetRowDto,
  ): Promise<ApiResponse<any>> {
    const data = await this.toolsService.addSheetRow(circleId, sheetId, userId, dto);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Delete('planning-sheets/:sheetId/rows/:rowId')
  async deleteSheetRow(
    @Param('circleId') circleId: string,
    @Param('sheetId') sheetId: string,
    @Param('rowId') rowId: string,
    @CurrentUser('id') userId: string,
  ): Promise<ApiResponse<any>> {
    const data = await this.toolsService.deleteSheetRow(circleId, sheetId, rowId, userId);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Put('planning-sheets/:sheetId/cells/:cellId')
  async updateSheetCell(
    @Param('circleId') circleId: string,
    @Param('sheetId') sheetId: string,
    @Param('cellId') cellId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: UpdateSheetCellDto,
  ): Promise<ApiResponse<any>> {
    const data = await this.toolsService.updateSheetCell(circleId, sheetId, cellId, userId, dto);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Post('planning-sheets/:sheetId/share')
  async sharePlanningSheet(
    @Param('circleId') circleId: string,
    @Param('sheetId') sheetId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: SharePlanningSheetDto,
  ): Promise<ApiResponse<any>> {
    const data = await this.toolsService.sharePlanningSheet(circleId, sheetId, userId, dto.channelId);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Delete('planning-sheets/:sheetId')
  async deletePlanningSheet(
    @Param('circleId') circleId: string,
    @Param('sheetId') sheetId: string,
    @CurrentUser('id') userId: string,
  ): Promise<ApiResponse<any>> {
    const data = await this.toolsService.deletePlanningSheet(circleId, sheetId, userId);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  // ===========================================================================
  // 6. LIVE LOCATION SHARING (UC19)
  // ===========================================================================

  @Get('live-locations')
  async getActiveLiveLocations(
    @Param('circleId') circleId: string,
    @CurrentUser('id') userId: string,
  ): Promise<ApiResponse<any>> {
    const data = await this.toolsService.getActiveLiveLocations(circleId, userId);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Post('live-locations/start')
  async startLiveLocation(
    @Param('circleId') circleId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: StartLiveLocationDto,
  ): Promise<ApiResponse<any>> {
    const data = await this.toolsService.startLiveLocation(circleId, userId, dto);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Put('live-locations')
  async updateLiveLocation(
    @Param('circleId') circleId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: UpdateLiveLocationDto,
  ): Promise<ApiResponse<any>> {
    const data = await this.toolsService.updateLiveLocation(circleId, userId, dto);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Post('live-locations/stop')
  async stopLiveLocation(
    @Param('circleId') circleId: string,
    @CurrentUser('id') userId: string,
  ): Promise<ApiResponse<any>> {
    const data = await this.toolsService.stopLiveLocation(circleId, userId);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  // ===========================================================================
  // 6.1 MEETING POINT (UC19)
  // ===========================================================================

  @Get('meeting-point')
  async getMeetingPoint(
    @Param('circleId') circleId: string,
    @CurrentUser('id') userId: string,
  ): Promise<ApiResponse<any>> {
    const data = await this.toolsService.getMeetingPoint(circleId, userId);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Put('meeting-point')
  async setMeetingPoint(
    @Param('circleId') circleId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: SetMeetingPointDto,
  ): Promise<ApiResponse<any>> {
    const data = await this.toolsService.setMeetingPoint(circleId, userId, dto);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Delete('meeting-point')
  async deleteMeetingPoint(
    @Param('circleId') circleId: string,
    @CurrentUser('id') userId: string,
  ): Promise<ApiResponse<any>> {
    const data = await this.toolsService.deleteMeetingPoint(circleId, userId);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  // ===========================================================================
  // 7. GROUP POLL (UC15)
  // ===========================================================================

  @Get('polls')
  @UseInterceptors(EtagInterceptor)
  async getPolls(
    @Param('circleId') circleId: string,
    @CurrentUser('id') userId: string,
  ): Promise<ApiResponse<any>> {
    const data = await this.toolsService.getPolls(circleId, userId);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Get('polls/:pollId')
  @UseInterceptors(EtagInterceptor)
  async getPollById(
    @Param('circleId') circleId: string,
    @Param('pollId') pollId: string,
    @CurrentUser('id') userId: string,
  ): Promise<ApiResponse<any>> {
    const data = await this.toolsService.getPollById(circleId, pollId, userId);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Post('polls')
  @HttpCode(HttpStatus.CREATED)
  async createPoll(
    @Param('circleId') circleId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: CreatePollDto,
  ): Promise<ApiResponse<any>> {
    const data = await this.toolsService.createPoll(circleId, userId, dto);
    return {
      success: true,
      statusCode: HttpStatus.CREATED,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Put('polls/:pollId')
  async updatePoll(
    @Param('circleId') circleId: string,
    @Param('pollId') pollId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: UpdatePollDto,
  ): Promise<ApiResponse<any>> {
    const data = await this.toolsService.updatePoll(circleId, pollId, userId, dto);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Post('polls/:pollId/options')
  async addPollOption(
    @Param('circleId') circleId: string,
    @Param('pollId') pollId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: AddPollOptionDto,
  ): Promise<ApiResponse<any>> {
    const data = await this.toolsService.addPollOption(circleId, pollId, userId, dto);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Post('polls/:pollId/vote')
  async votePoll(
    @Param('circleId') circleId: string,
    @Param('pollId') pollId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: VotePollDto,
  ): Promise<ApiResponse<any>> {
    const data = await this.toolsService.votePoll(circleId, pollId, userId, dto);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Put('polls/:pollId/close')
  async closePoll(
    @Param('circleId') circleId: string,
    @Param('pollId') pollId: string,
    @CurrentUser('id') userId: string,
  ): Promise<ApiResponse<any>> {
    const data = await this.toolsService.closePoll(circleId, pollId, userId);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  @Delete('polls/:pollId')
  async deletePoll(
    @Param('circleId') circleId: string,
    @Param('pollId') pollId: string,
    @CurrentUser('id') userId: string,
  ): Promise<ApiResponse<any>> {
    const data = await this.toolsService.deletePoll(circleId, pollId, userId);
    return {
      success: true,
      statusCode: HttpStatus.OK,
      data,
      timestamp: new Date().toISOString(),
    };
  }
}
