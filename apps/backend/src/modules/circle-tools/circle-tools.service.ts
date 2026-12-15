import {
  Injectable,
  Inject,
  Optional,
  forwardRef,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { RedisService } from '../../database/redis.service';
import { CirclesService } from '../circles/circles.service';
import { ChatGateway } from '../chat/chat.gateway';
import { ImageKitStorageService } from '../storage/imagekit-storage.service';
import { NotificationEventsService } from '../notifications/notification-events.service';
import {
  CreateSharedAlbumDto,
  UpdateSharedAlbumDto,
  AddPhotosDto,
  CreateWheelDto,
  UpdateWheelDto,
  CreateWheelFolderDto,
  UpdateWheelFolderDto,
  CreateAnonymousPostDto,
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
  StartLiveLocationDto,
  UpdateLiveLocationDto,
  SetMeetingPointDto,
  CreatePollDto,
  UpdatePollDto,
  VotePollDto,
  AddPollOptionDto,
  LiveSpinWheelDto,
  UpdateLiveWheelSettingsDto,
} from './dto/circle-tools.dto';
import {
  SpinWheelResult,
  LiveWheelSession,
  MediaHubPage,
  MediaHubResponse,
  MediaHubQuery,
} from '@circle/types';
import {
  CircleToolsSupportService,
  PASTEL_WHEEL_COLORS,
  DEFAULT_FOUR_WHEELS_DATA,
} from './services/circle-tools-support.service';
import { SharedAlbumService } from './services/shared-album.service';
import { DecisionWheelService } from './services/decision-wheel.service';
import { LiveWheelService } from './services/live-wheel.service';
import { AnonymousPostService } from './services/anonymous-post.service';
import { CalendarEventService } from './services/calendar-event.service';
import { PlanningSheetService } from './services/planning-sheet.service';
import { LiveLocationService } from './services/live-location.service';
import { PollService } from './services/poll.service';

export { PASTEL_WHEEL_COLORS, DEFAULT_FOUR_WHEELS_DATA };

@Injectable()
export class CircleToolsService {
  private readonly support: CircleToolsSupportService;
  private readonly sharedAlbumService: SharedAlbumService;
  private readonly decisionWheelService: DecisionWheelService;
  private readonly liveWheelService: LiveWheelService;
  private readonly anonymousPostService: AnonymousPostService;
  private readonly calendarEventService: CalendarEventService;
  private readonly planningSheetService: PlanningSheetService;
  private readonly liveLocationService: LiveLocationService;
  private readonly pollService: PollService;

  constructor(
    prisma: PrismaService,
    @Optional()
    @Inject(forwardRef(() => ChatGateway))
    chatGateway?: ChatGateway,
    @Optional() notificationEvents?: NotificationEventsService,
    @Optional() imageKit?: ImageKitStorageService,
    @Optional() redis?: RedisService,
    @Optional()
    @Inject(forwardRef(() => CirclesService))
    circlesService?: CirclesService,
    @Optional() support?: CircleToolsSupportService,
    @Optional() sharedAlbumService?: SharedAlbumService,
    @Optional() decisionWheelService?: DecisionWheelService,
    @Optional() liveWheelService?: LiveWheelService,
    @Optional() anonymousPostService?: AnonymousPostService,
    @Optional() calendarEventService?: CalendarEventService,
    @Optional() planningSheetService?: PlanningSheetService,
    @Optional() liveLocationService?: LiveLocationService,
    @Optional() pollService?: PollService,
  ) {
    this.support = support ?? new CircleToolsSupportService(prisma, redis, circlesService);
    this.sharedAlbumService =
      sharedAlbumService ?? new SharedAlbumService(prisma, this.support, chatGateway, imageKit);
    this.decisionWheelService =
      decisionWheelService ?? new DecisionWheelService(prisma, this.support, chatGateway);
    this.liveWheelService =
      liveWheelService ??
      new LiveWheelService(prisma, this.support, this.decisionWheelService, chatGateway);
    this.anonymousPostService =
      anonymousPostService ?? new AnonymousPostService(prisma, this.support, chatGateway);
    this.calendarEventService =
      calendarEventService ??
      new CalendarEventService(prisma, this.support, chatGateway, notificationEvents);
    this.planningSheetService =
      planningSheetService ?? new PlanningSheetService(prisma, this.support, chatGateway);
    this.liveLocationService =
      liveLocationService ?? new LiveLocationService(prisma, this.support, chatGateway, redis);
    this.pollService =
      pollService ?? new PollService(prisma, this.support, chatGateway, notificationEvents);
    if (!decisionWheelService) {
      this.decisionWheelService.setLiveWheelService(this.liveWheelService);
    }
  }

  getActiveLiveWheelSnapshot(circleId: string): LiveWheelSession | null {
    return this.support.getActiveLiveWheelSnapshot(circleId);
  }

  getMemberOrThrow(circleId: string, userId: string) {
    return this.support.getMemberOrThrow(circleId, userId);
  }

  // ===========================================================================
  // 1. SHARED ALBUM & MEDIA HUB (UC14)
  // ===========================================================================

  getAlbums(circleId: string, userId: string) {
    return this.sharedAlbumService.getAlbums(circleId, userId);
  }

  getAlbumById(circleId: string, albumId: string, userId: string) {
    return this.sharedAlbumService.getAlbumById(circleId, albumId, userId);
  }

  createAlbum(circleId: string, userId: string, dto: CreateSharedAlbumDto) {
    return this.sharedAlbumService.createAlbum(circleId, userId, dto);
  }

  updateAlbum(circleId: string, albumId: string, userId: string, dto: UpdateSharedAlbumDto) {
    return this.sharedAlbumService.updateAlbum(circleId, albumId, userId, dto);
  }

  deleteAlbum(circleId: string, albumId: string, userId: string) {
    return this.sharedAlbumService.deleteAlbum(circleId, albumId, userId);
  }

  addPhotos(circleId: string, albumId: string, userId: string, dto: AddPhotosDto) {
    return this.sharedAlbumService.addPhotos(circleId, albumId, userId, dto);
  }

  deletePhoto(circleId: string, photoId: string, userId: string) {
    return this.sharedAlbumService.deletePhoto(circleId, photoId, userId);
  }

  getMediaHub(circleId: string, userId: string): Promise<MediaHubResponse>;
  getMediaHub(
    circleId: string,
    userId: string,
    query: MediaHubQuery,
    after?: { sentAt: number; id: string; linkIndex: number },
  ): Promise<MediaHubPage>;
  getMediaHub(
    circleId: string,
    userId: string,
    query?: MediaHubQuery,
    after?: { sentAt: number; id: string; linkIndex: number },
  ): Promise<MediaHubResponse | MediaHubPage> {
    if (query === undefined) {
      return this.sharedAlbumService.getMediaHub(circleId, userId);
    }
    return this.sharedAlbumService.getMediaHub(circleId, userId, query, after);
  }

  // ===========================================================================
  // 2. DECISION WHEEL & WHEEL FOLDERS (UC16)
  // ===========================================================================

  getWheels(circleId: string, userId: string) {
    return this.decisionWheelService.getWheels(circleId, userId);
  }

  createWheel(circleId: string, userId: string, dto: CreateWheelDto) {
    return this.decisionWheelService.createWheel(circleId, userId, dto);
  }

  updateWheel(circleId: string, wheelId: string, userId: string, dto: UpdateWheelDto) {
    return this.decisionWheelService.updateWheel(circleId, wheelId, userId, dto);
  }

  spinAllWheels(circleId: string, userId: string): Promise<SpinWheelResult[]> {
    return this.decisionWheelService.spinAllWheels(circleId, userId);
  }

  spinWheel(circleId: string, wheelId: string, userId: string): Promise<SpinWheelResult> {
    return this.decisionWheelService.spinWheel(circleId, wheelId, userId);
  }

  deleteAllWheels(circleId: string, userId: string, defaultTitle?: string) {
    return this.decisionWheelService.deleteAllWheels(circleId, userId, defaultTitle);
  }

  deleteWheel(circleId: string, wheelId: string, userId: string) {
    return this.decisionWheelService.deleteWheel(circleId, wheelId, userId);
  }

  shareWheelResultsToChat(circleId: string, userId: string, results: { wheelTitle: string; winner: string }[]) {
    return this.decisionWheelService.shareWheelResultsToChat(circleId, userId, results);
  }

  ensureFourWheels(circleId: string) {
    return this.decisionWheelService.ensureFourWheels(circleId);
  }

  getWheelFolders(circleId: string, userId: string) {
    return this.decisionWheelService.getWheelFolders(circleId, userId);
  }

  createWheelFolder(circleId: string, userId: string, dto: CreateWheelFolderDto) {
    return this.decisionWheelService.createWheelFolder(circleId, userId, dto);
  }

  restoreWheelFolder(circleId: string, folderId: string, userId: string) {
    return this.decisionWheelService.restoreWheelFolder(circleId, folderId, userId);
  }

  updateWheelFolder(circleId: string, folderId: string, userId: string, dto: UpdateWheelFolderDto) {
    return this.decisionWheelService.updateWheelFolder(circleId, folderId, userId, dto);
  }

  deleteWheelFolder(circleId: string, folderId: string, userId: string) {
    return this.decisionWheelService.deleteWheelFolder(circleId, folderId, userId);
  }

  // ===========================================================================
  // 2B. LIVE WHEEL (SYNCHRONIZED REALTIME WHEEL)
  // ===========================================================================

  getActiveLiveWheel(circleId: string, userId: string): Promise<LiveWheelSession | null> {
    return this.liveWheelService.getActiveLiveWheel(circleId, userId);
  }

  syncActiveLiveWheelFromDb(circleId: string): Promise<LiveWheelSession | null> {
    return this.liveWheelService.syncActiveLiveWheelFromDb(circleId);
  }

  createLiveWheelStage(circleId: string, userId: string, sessionId?: string): Promise<LiveWheelSession> {
    return this.liveWheelService.createLiveWheelStage(circleId, userId, sessionId);
  }

  joinLiveWheel(circleId: string, userId: string, sessionId?: string): Promise<LiveWheelSession | null> {
    return this.liveWheelService.joinLiveWheel(circleId, userId, sessionId);
  }

  liveRemoveResult(circleId: string, userId: string, dto: { wheelId?: string; optionLabel?: string; removeAll?: boolean }): Promise<LiveWheelSession> {
    return this.liveWheelService.liveRemoveResult(circleId, userId, dto);
  }

  liveClearResults(circleId: string, userId: string): Promise<LiveWheelSession> {
    return this.liveWheelService.liveClearResults(circleId, userId);
  }

  liveSpinWheel(circleId: string, userId: string, dto: LiveSpinWheelDto): Promise<LiveWheelSession> {
    return this.liveWheelService.liveSpinWheel(circleId, userId, dto);
  }

  updateLiveWheelSettings(circleId: string, userId: string, dto: UpdateLiveWheelSettingsDto): Promise<LiveWheelSession> {
    return this.liveWheelService.updateLiveWheelSettings(circleId, userId, dto);
  }

  leaveLiveWheelStage(circleId: string, userId: string): Promise<{ success: boolean }> {
    return this.liveWheelService.leaveLiveWheelStage(circleId, userId);
  }

  closeLiveWheelStage(
    circleId: string,
    userId: string,
    results?: { wheelTitle: string; winner: string }[],
  ): Promise<{ success: boolean }> {
    return this.liveWheelService.closeLiveWheelStage(circleId, userId, results);
  }

  dismissLiveCelebration(circleId: string, userId: string): Promise<{ success: boolean }> {
    return this.liveWheelService.dismissLiveCelebration(circleId, userId);
  }

  // ===========================================================================
  // 3. ANONYMOUS POST / WORDS UNSAID (UC21)
  // ===========================================================================

  getAnonymousPosts(
    circleId: string,
    userId: string,
    postId?: string,
    page?: { take: number; before?: { postedAt: Date; id: string } },
  ) {
    return this.anonymousPostService.getAnonymousPosts(circleId, userId, postId, page);
  }

  getAnonymousPostsPage(circleId: string, userId: string, cursor?: string) {
    return this.anonymousPostService.getAnonymousPostsPage(circleId, userId, cursor);
  }

  createAnonymousPost(circleId: string, userId: string, dto: CreateAnonymousPostDto) {
    return this.anonymousPostService.createAnonymousPost(circleId, userId, dto);
  }

  toggleAnonymousPostReaction(circleId: string, postId: string, userId: string, emoji: string) {
    return this.anonymousPostService.toggleAnonymousPostReaction(circleId, postId, userId, emoji);
  }

  deleteAnonymousPost(circleId: string, postId: string, userId: string) {
    return this.anonymousPostService.deleteAnonymousPost(circleId, postId, userId);
  }

  // ===========================================================================
  // 4. GROUP CALENDAR & REMINDERS (UC17)
  // ===========================================================================

  getCalendarEvents(circleId: string, userId: string, month?: number, year?: number) {
    return this.calendarEventService.getCalendarEvents(circleId, userId, month, year);
  }

  getUpcomingCalendarEvents(circleId: string, userId: string, limit?: number) {
    return this.calendarEventService.getUpcomingCalendarEvents(circleId, userId, limit);
  }

  getCalendarEventById(circleId: string, eventId: string, userId: string) {
    return this.calendarEventService.getCalendarEventById(circleId, eventId, userId);
  }

  createCalendarEvent(circleId: string, userId: string, dto: CreateCalendarEventDto) {
    return this.calendarEventService.createCalendarEvent(circleId, userId, dto);
  }

  updateCalendarEvent(circleId: string, eventId: string, userId: string, dto: UpdateCalendarEventDto) {
    return this.calendarEventService.updateCalendarEvent(circleId, eventId, userId, dto);
  }

  cancelCalendarEvent(circleId: string, eventId: string, userId: string) {
    return this.calendarEventService.cancelCalendarEvent(circleId, eventId, userId);
  }

  deleteCalendarEvent(circleId: string, eventId: string, userId: string) {
    return this.calendarEventService.deleteCalendarEvent(circleId, eventId, userId);
  }

  respondEventRsvp(circleId: string, eventId: string, userId: string, dto: RespondEventRsvpDto) {
    return this.calendarEventService.respondEventRsvp(circleId, eventId, userId, dto);
  }

  shareCalendarEventToChat(circleId: string, eventId: string, userId: string) {
    return this.calendarEventService.shareCalendarEventToChat(circleId, eventId, userId);
  }

  // ===========================================================================
  // 5. COLLABORATIVE PLANNING SHEET (UC18)
  // ===========================================================================

  getPlanningSheets(circleId: string, userId: string) {
    return this.planningSheetService.getPlanningSheets(circleId, userId);
  }

  getPlanningSheetById(
    circleId: string,
    sheetId: string,
    userId: string,
    pagination?: { limit?: number; offset?: number },
  ) {
    return this.planningSheetService.getPlanningSheetById(circleId, sheetId, userId, pagination);
  }

  createPlanningSheet(circleId: string, userId: string, dto: CreatePlanningSheetDto) {
    return this.planningSheetService.createPlanningSheet(circleId, userId, dto);
  }

  updatePlanningSheet(circleId: string, sheetId: string, userId: string, dto: UpdatePlanningSheetDto) {
    return this.planningSheetService.updatePlanningSheet(circleId, sheetId, userId, dto);
  }

  deletePlanningSheet(circleId: string, sheetId: string, userId: string) {
    return this.planningSheetService.deletePlanningSheet(circleId, sheetId, userId);
  }

  addSheetColumn(circleId: string, sheetId: string, userId: string, dto: AddSheetColumnDto) {
    return this.planningSheetService.addSheetColumn(circleId, sheetId, userId, dto);
  }

  updateSheetColumn(circleId: string, sheetId: string, columnId: string, userId: string, dto: UpdateSheetColumnDto) {
    return this.planningSheetService.updateSheetColumn(circleId, sheetId, columnId, userId, dto);
  }

  deleteSheetColumn(circleId: string, sheetId: string, columnId: string, userId: string) {
    return this.planningSheetService.deleteSheetColumn(circleId, sheetId, columnId, userId);
  }

  reorderSheetColumns(circleId: string, sheetId: string, userId: string, dto: ReorderSheetColumnsDto) {
    return this.planningSheetService.reorderSheetColumns(circleId, sheetId, userId, dto);
  }

  addSheetRow(circleId: string, sheetId: string, userId: string, dto: AddSheetRowDto) {
    return this.planningSheetService.addSheetRow(circleId, sheetId, userId, dto);
  }

  deleteSheetRow(circleId: string, sheetId: string, rowId: string, userId: string) {
    return this.planningSheetService.deleteSheetRow(circleId, sheetId, rowId, userId);
  }

  updateSheetCell(circleId: string, sheetId: string, rowId: string, userId: string, dto: UpdateSheetCellDto) {
    return this.planningSheetService.updateSheetCell(circleId, sheetId, rowId, userId, dto);
  }

  sharePlanningSheet(circleId: string, sheetId: string, userId: string, channelId?: string) {
    return this.planningSheetService.sharePlanningSheet(circleId, sheetId, userId, channelId);
  }

  // ===========================================================================
  // 6 & 8. LIVE LOCATION SHARING & MEETING POINT (UC19)
  // ===========================================================================

  getActiveLiveLocations(circleId: string, userId: string) {
    return this.liveLocationService.getActiveLiveLocations(circleId, userId);
  }

  startLiveLocation(circleId: string, userId: string, dto: StartLiveLocationDto) {
    return this.liveLocationService.startLiveLocation(circleId, userId, dto);
  }

  updateLiveLocation(circleId: string, userId: string, dto: UpdateLiveLocationDto) {
    return this.liveLocationService.updateLiveLocation(circleId, userId, dto);
  }

  stopLiveLocation(circleId: string, userId: string) {
    return this.liveLocationService.stopLiveLocation(circleId, userId);
  }

  getMeetingPoint(circleId: string, userId: string) {
    return this.liveLocationService.getMeetingPoint(circleId, userId);
  }

  setMeetingPoint(circleId: string, userId: string, dto: SetMeetingPointDto) {
    return this.liveLocationService.setMeetingPoint(circleId, userId, dto);
  }

  deleteMeetingPoint(circleId: string, userId: string) {
    return this.liveLocationService.deleteMeetingPoint(circleId, userId);
  }

  // ===========================================================================
  // 7. GROUP POLL (UC15)
  // ===========================================================================

  getPolls(circleId: string, userId: string) {
    return this.pollService.getPolls(circleId, userId);
  }

  getPollById(circleId: string, pollId: string, userId: string) {
    return this.pollService.getPollById(circleId, pollId, userId);
  }

  createPoll(circleId: string, userId: string, dto: CreatePollDto) {
    return this.pollService.createPoll(circleId, userId, dto);
  }

  updatePoll(circleId: string, pollId: string, userId: string, dto: UpdatePollDto) {
    return this.pollService.updatePoll(circleId, pollId, userId, dto);
  }

  votePoll(circleId: string, pollId: string, userId: string, dto: VotePollDto) {
    return this.pollService.votePoll(circleId, pollId, userId, dto);
  }

  addPollOption(circleId: string, pollId: string, userId: string, dto: AddPollOptionDto) {
    return this.pollService.addPollOption(circleId, pollId, userId, dto);
  }

  closePoll(circleId: string, pollId: string, userId: string) {
    return this.pollService.closePoll(circleId, pollId, userId);
  }

  deletePoll(circleId: string, pollId: string, userId: string) {
    return this.pollService.deletePoll(circleId, pollId, userId);
  }
}
