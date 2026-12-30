/**
 * CIRCLE — Shared Types & Contracts
 * Single source of truth for DTOs, domain models, and API responses.
 */

// ======================================================================// API CONTRACTS
// ======================================================================
export interface ApiResponse<T> {
  success: boolean;
  statusCode: number;
  message?: string;
  data: T;
  timestamp: string;
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  };
}

export interface BaseEntity {
  id: string;
  createdAt: string;
  updatedAt: string;
}

// ======================================================================// ENUMS
// ======================================================================
export enum GlobalRole {
  USER = "USER",
  ADMIN = "ADMIN",
}

export enum MemberRole {
  OWNER = "OWNER",
  ADMIN = "ADMIN",
  MODERATOR = "MODERATOR",
  MEMBER = "MEMBER",
}

export enum ChannelType {
  TEXT = "TEXT",
  VOICE = "VOICE",
}

export enum MessageType {
  TEXT = "TEXT",
  FILE = "FILE",
  VOICE = "VOICE",
}

export enum CallType {
  AUDIO = "AUDIO",
  VIDEO = "VIDEO",
}

export enum CallStatus {
  ACTIVE = "ACTIVE",
  ENDED = "ENDED",
}

export enum JoinRequestStatus {
  PENDING = "PENDING",
  APPROVED = "APPROVED",
  REJECTED = "REJECTED",
}

// ======================================================================// AUTH CONTRACTS
// ======================================================================
export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface AuthUserData {
  id: string;
  email: string;
  globalRole: GlobalRole;
  profile?: UserProfileEntity | null;
  /** False for accounts created via Google that have not set a password yet (issue #247). */
  hasPassword?: boolean;
}

export type GoogleLoginPlatform = 'web' | 'mobile';

export interface GoogleLoginStart {
  url: string;
  proof: string;
}

export type GoogleLoginResult = AuthResponseData | { requiresPassword: true };

export interface AuthResponseData {
  user: AuthUserData;
  tokens: AuthTokens;
}

export interface SessionEntity {
  id: string;
  deviceType: 'MOBILE' | 'DESKTOP' | 'TABLET' | 'UNKNOWN';
  browser: string;
  os: string;
  ipAddress: string | null;
  isCurrent: boolean;
  createdAt: string;
  expiresAt: string;
}

// ======================================================================// DOMAIN ENTITIES
// ======================================================================
export interface UserProfileEntity {
  id: string;
  userId: string;
  handle?: string | null;
  displayName: string;
  avatarUrl?: string | null;
  bio?: string | null;
  dateOfBirth?: string | null;
  updatedAt: string;
}

export interface PublicUserEntity {
  id: string;
  handle: string;
  displayName: string;
  avatarUrl?: string | null;
  bio?: string | null;
}

export interface UserEntity extends BaseEntity {
  email: string;
  isActivated: boolean;
  globalRole: GlobalRole;
  profile?: UserProfileEntity | null;
}

export interface CircleEntity extends BaseEntity {
  name: string;
  avatarUrl?: string | null;
  inviteCode: string;
  isPrivate: boolean;
  maxMembers?: number | null;
  themeColor?: string | null;
  role?: MemberRole;
  memberCount?: number;
}

export interface CircleInvitePreview {
  name: string;
  avatarUrl?: string | null;
  memberCount: number;
  maxMembers: number;
  isPrivate: boolean;
  isFull?: boolean;
  membershipStatus?: 'NONE' | 'ACTIVE' | 'PENDING';
  circleId?: string;
}

export interface CircleDetailResponse extends CircleEntity {
  role?: MemberRole;
  memberCount: number;
  channels: ChannelEntity[];
  members?: CircleMemberEntity[];
}

export interface CircleMemberEntity {
  id: string;
  circleId: string;
  userId: string;
  role: MemberRole;
  nickname?: string | null;
  joinedAt: string;
  updatedAt: string;
  user?: UserEntity;
}

export interface CircleInviteEntity extends BaseEntity {
  circleId: string;
  code: string;
  createdById: string;
  expiresAt?: string | null;
  maxUses?: number | null;
  useCount: number;
  createdBy?: CircleMemberEntity;
}

export interface CircleJoinRequestEntity extends BaseEntity {
  circleId: string;
  userId: string;
  message?: string | null;
  status: JoinRequestStatus;
  user?: UserEntity;
}

export interface ChannelEntity {
  id: string;
  circleId: string;
  name: string;
  type: ChannelType;
  topic?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ReactionEntity {
  id: string;
  messageId: string;
  memberId: string;
  emoji: string;
  createdAt: string;
  member?: CircleMemberEntity;
}

export interface PinnedRecordEntity {
  id: string;
  circleId: string;
  messageId: string;
  pinnedAt: string;
}

export interface MessageSenderEntity {
  id: string;
  circleId: string;
  userId: string;
  role: MemberRole;
  nickname?: string | null;
  joinedAt: string;
  updatedAt: string;
  user?: {
    id: string;
    email?: string;
    isActivated?: boolean;
    globalRole?: GlobalRole;
    createdAt?: string;
    updatedAt?: string;
    profile?: {
      id?: string;
      userId?: string;
      handle?: string | null;
      displayName: string;
      avatarUrl?: string | null;
      bio?: string | null;
      dateOfBirth?: string | null;
      updatedAt?: string;
    } | null;
  };
}

export interface MessageEntity {
  id: string;
  channelId: string;
  memberId: string;
  type: MessageType;
  content?: string | null;
  fileUrl?: string | null;
  fileName?: string | null;
  fileSize?: number | null;
  audioDuration?: number | null;
  replyToId?: string | null;
  sentAt: string;
  updatedAt: string;
  deletedAt?: string | null;
  previousContent?: string | null;
  sender?: MessageSenderEntity;
  replyTo?: {
    id: string;
    content?: string | null;
    type: MessageType;
    sender?: {
      id: string;
      nickname?: string | null;
      user?: {
        id: string;
        profile?: {
          displayName: string;
          avatarUrl?: string | null;
        } | null;
      };
    };
  } | null;
  reactions?: ReactionEntity[];
  reactionCounts?: Record<string, number>;
  userReactions?: string[];
  isPinned?: boolean;
  status?: 'SENDING' | 'SENT' | 'FAILED';
  tempId?: string;
  readers?: MessageReaderEntity[];
  receipts?: MessageReceiptEntity[];
}

export interface CursorPaginatedMessages {
  messages: MessageEntity[];
  nextCursor?: string | null;
  hasMore: boolean;
}

export interface SearchMessagesResult {
  messages: MessageEntity[];
  items?: MessageEntity[];
  nextCursor?: string | null;
  hasMore?: boolean;
  total: number;
}

export interface CalendarEventSystemMessagePayload {
  eventId: string;
  title: string;
  startTime: string;
  endTime?: string | null;
  location?: string | null;
  creatorName?: string;
}

export interface MomentVisibilityEntity {
  id: string;
  momentId: string;
  circleId: string;
  createdAt: string;
  circle?: {
    id: string;
    name: string;
    avatarUrl?: string | null;
  };
}

export interface MomentReactionEntity {
  id: string;
  momentId: string;
  userId: string;
  emoji: string;
  createdAt: string;
  user?: {
    id: string;
    displayName: string;
    avatarUrl?: string | null;
  };
}

export type MomentMediaType = 'IMAGE' | 'VIDEO';

export interface MomentEntity {
  processingStatus?: "PROCESSING" | "READY" | "FAILED";
  id: string;
  authorId: string;
  photoUrl: string;
  mediaType: MomentMediaType;
  photoLibraryVideoUrl?: string;
  caption?: string | null;
  locationName?: string | null;
  address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  capturedAt: string;
  createdAt: string;
  updatedAt: string;
  author?: {
    id: string;
    email: string;
    profile?: {
      displayName: string;
      handle?: string | null;
      fullName?: string | null;
      avatarUrl?: string | null;
    } | null;
  };
  visibilities?: MomentVisibilityEntity[];
  reactions?: MomentReactionEntity[];
  reactionCounts?: Record<string, number>;
  userReaction?: string | null;
}

export interface CreateMomentInput {
  photoUrl: string;
  mediaType?: MomentMediaType;
  caption?: string;
  circleIds: string[];
  locationName?: string | null;
  address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
}

export interface ReactMomentInput {
  emoji: string;
}

export interface ReplyMomentInput {
  message: string;
  circleId: string;
}

export interface PlanningSheetEntity {
  id: string;
  circleId: string;
  createdById: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export interface CallSessionEntity {
  id: string;
  circleId: string;
  callType: CallType;
  status: CallStatus;
  startedAt: string;
  endedAt?: string | null;
}

// ======================================================================// STORAGE & MEDIA CONTRACTS (CLOUDFLARE R2)
// ======================================================================
export type StorageFolder = 'moments' | 'avatars' | 'attachments' | 'albums';

export type StorageMediaVariant = 'thumb' | 'grid' | 'full';

export interface ResolveStorageMediaRequest {
  urls: string[];
  variant?: StorageMediaVariant;
  circleId?: string;
}

export interface ResolveStorageMediaBatchResponse {
  resolved: Record<string, string>;
}

export interface HomeSummaryCircleItem {
  circleId: string;
  name: string;
  avatarUrl?: string | null;
  themeColor?: string | null;
  role: MemberRole;
  memberCount: number;
  unreadCount: number;
  unreadChatCount?: number;
  unreadMomentCount?: number;
  upcomingEvents: CalendarEventEntity[];
  activePolls: GroupPollEntity[];
  activeCall: CallSessionEntity | null;
  activeWheel: LiveWheelSession | null;
}

export interface HomeSummaryResponse {
  circles: HomeSummaryCircleItem[];
  totalUnreadCount: number;
}

export interface PresignedUploadRequest {
  folder: StorageFolder;
  fileName: string;
  contentType: string;
  fileSize?: number;
}

export interface PresignedUploadResponse {
  uploadUrl: string;
  publicUrl: string;
  key: string;
  method: 'PUT' | 'POST';
  headers?: Record<string, string>;
  expiresInSeconds: number;
}

export interface DirectUploadResponse {
  publicUrl: string;
  key: string;
  fileName: string;
  fileSize: number;
  contentType: string;
}

// ======================================================================// PRESENCE & REALTIME STATUS CONTRACTS
// ======================================================================
export type UserStatus = 'ONLINE' | 'AWAY' | 'OFFLINE';

export interface UserPresenceEntity {
  userId: string;
  status: UserStatus;
  lastActiveAt: string;
}

export interface CirclePresenceSyncPayload {
  circleId: string;
  onlineUserIds: string[];
}

export interface UserPresenceChangePayload {
  userId: string;
  status: UserStatus;
  circleIds: string[];
  timestamp: string;
}

// ======================================================================// READ RECEIPTS & MODERATION REPORT CONTRACTS
// ======================================================================
export interface MessageReaderEntity {
  userId: string;
  displayName: string;
  avatarUrl?: string | null;
  readAt: string;
}

export interface MessageReceiptEntity {
  id: string;
  messageId: string;
  userId: string;
  readAt: string;
  user?: {
    id: string;
    email: string;
    profile?: {
      displayName: string;
      avatarUrl?: string | null;
    } | null;
  };
}

export enum ReportTargetType {
  CIRCLE = "CIRCLE",
  USER = "USER",
}

export enum ReportStatus {
  PENDING = "PENDING",
  REVIEWED = "REVIEWED",
  RESOLVED = "RESOLVED",
  DISMISSED = "DISMISSED",
}

export interface CircleReportEntity {
  id: string;
  reporterId: string;
  circleId: string;
  targetUserId?: string | null;
  targetType: ReportTargetType;
  reason: string;
  details?: string | null;
  status: ReportStatus;
  createdAt: string;
  updatedAt: string;
}

export interface CreateReportInput {
  targetType?: ReportTargetType;
  targetUserId?: string | null;
  reason: string;
  details?: string | null;
}

// ======================================================================// 10. WEBRTC & REALTIME CALL CONTRACTS (UC12, SPIKE-RTC-001)
// ======================================================================
export interface IceServerConfig {
  urls: string | string[];
  username?: string;
  credential?: string;
}

export interface IceServersResponse {
  iceServers: IceServerConfig[];
}

export interface CallParticipantEntity {
  id: string;
  callSessionId: string;
  memberId: string;
  joinedAt: string;
  leftAt?: string | null;
  member?: {
    id: string;
    userId: string;
    role: MemberRole;
    nickname?: string | null;
    user?: {
      id: string;
      email: string;
      profile?: {
        displayName: string;
        avatarUrl?: string | null;
      } | null;
    };
  };
}

export interface CallSessionDetailEntity extends CallSessionEntity {
  circle?: {
    id: string;
    name: string;
    avatarUrl?: string | null;
  };
  participants: CallParticipantEntity[];
}

export interface InitiateCallInput {
  circleId: string;
  callType?: CallType;
}

export interface InitiateCallResponse {
  callSession: CallSessionDetailEntity;
  iceServers: IceServerConfig[];
  /** False when the caller joined a call that was already running, so nobody is rung again. */
  isNewCall: boolean;
}

export interface CallIncomingEventPayload {
  callSessionId: string;
  circleId: string;
  circleName: string;
  callType: CallType;
  caller: {
    userId: string;
    displayName: string;
    avatarUrl?: string | null;
  };
  startedAt: string;
}

/** What a member is currently sending, shown to the other members of the call. */
export interface CallMediaState {
  audioMuted: boolean;
  videoMuted: boolean;
  screenSharing: boolean;
}

export type CallJoinErrorCode = 'CALL_FULL' | 'CALL_ENDED' | 'FORBIDDEN' | 'UNKNOWN';

export interface CallJoinRequest {
  callSessionId: string;
  /** True when the same client re-enters after a socket reconnect and keeps its peer connections. */
  resume?: boolean;
}

export type CallJoinResponse =
  | { success: true; participant: CallParticipantEntity; participantUserIds: string[] }
  | { success: false; error: string; code: CallJoinErrorCode };

export interface CallParticipantJoinedPayload {
  callSessionId: string;
  participant: CallParticipantEntity;
  /** False for a fresh client whose earlier peer connections are gone. Absent for older clients. */
  resumed?: boolean;
}

export interface CallParticipantLeftPayload {
  callSessionId: string;
  userId: string;
}

export interface CallMediaStatePayload extends CallMediaState {
  callSessionId: string;
  userId: string;
}

/** One member's view of its media connections. The server logs it to show how calls travel. */
export interface CallQualityReport {
  callSessionId: string;
  peers: number;
  /** Connections that go through the TURN relay. */
  relayed: number;
  averageRttMs: number | null;
  packetLossPercent: number | null;
}

export interface CallEndedPayload {
  callSessionId: string;
  circleId: string;
  endedAt: string;
  durationSeconds?: number;
}

export interface CallIceCandidate {
  candidate?: string;
  sdpMid?: string | null;
  sdpMLineIndex?: number | null;
  usernameFragment?: string | null;
}

export type WebRtcSignal = {
  /** The sender's connection. A new value means that the sender started over. */
  connectionId?: string;
} & (
  | {
      type: 'offer' | 'answer';
      sdp: string;
      /** Set on an offer and repeated by its answer, so a late answer is not used for a newer offer. */
      offerId?: string;
    }
  | { candidate: CallIceCandidate }
);

export interface WebRtcSignalPayload {
  callSessionId: string;
  targetUserId?: string;
  senderUserId?: string;
  signal: WebRtcSignal;
}
// ======================================================================// 11. CIRCLE UTILITIES & GROUP TOOLS CONTRACTS (UC14, UC16, UC17, UC21)
// ======================================================================
export interface PhotoEntity {
  id: string;
  sharedAlbumId?: string | null;
  fileUrl: string;
  caption?: string | null;
  width?: number | null;
  height?: number | null;
  uploaderId?: string | null;
  createdAt: string;
  uploader?: {
    id: string;
    userId: string;
    nickname?: string | null;
    user?: {
      id: string;
      email: string;
      profile?: {
        displayName: string;
        avatarUrl?: string | null;
      } | null;
    };
  } | null;
}

export interface SharedAlbumEntity {
  id: string;
  circleId: string;
  albumTitle: string;
  description?: string | null;
  createdById?: string | null;
  createdAt: string;
  updatedAt: string;
  photos?: PhotoEntity[];
  _count?: {
    photos: number;
  };
  rsvps?: CalendarEventRsvpEntity[];
  creator?: {
    id: string;
    userId: string;
    nickname?: string | null;
    user?: {
      id: string;
      email: string;
      profile?: {
        displayName: string;
        avatarUrl?: string | null;
      } | null;
    };
  } | null;
}

export interface CreateSharedAlbumInput {
  albumTitle: string;
  description?: string;
}

export interface UpdateSharedAlbumInput {
  albumTitle?: string;
  description?: string;
}

export interface AddPhotosInput {
  photos: {
    fileUrl: string;
    caption?: string;
    width?: number;
    height?: number;
  }[];
}

export interface MediaHubMediaItem {
  id: string;
  messageId?: string | null;
  channelId?: string | null;
  fileUrl: string;
  mediaKind?: 'image' | 'video';
  fileName?: string | null;
  caption?: string | null;
  createdAt: string;
  source: 'album' | 'chat';
  albumId?: string | null;
  albumTitle?: string | null;
  uploader?: {
    id: string;
    userId: string;
    nickname?: string | null;
    user?: {
      id: string;
      profile?: {
        displayName: string;
        avatarUrl?: string | null;
      } | null;
    };
  } | null;
}

export interface MediaHubLinkItem {
  id: string;
  messageId?: string | null;
  channelId?: string | null;
  url: string;
  domain: string;
  title?: string;
  sentAt: string;
  sender?: {
    id: string;
    userId: string;
    nickname?: string | null;
    user?: {
      id: string;
      profile?: {
        displayName: string;
        avatarUrl?: string | null;
      } | null;
    };
  } | null;
}

export interface MediaHubFileItem {
  id: string;
  messageId?: string | null;
  channelId?: string | null;
  fileUrl: string;
  fileName: string;
  fileSize?: number | null;
  extension?: string;
  sentAt: string;
  sender?: {
    id: string;
    userId: string;
    nickname?: string | null;
    user?: {
      id: string;
      profile?: {
        displayName: string;
        avatarUrl?: string | null;
      } | null;
    };
  } | null;
}

export interface MediaHubResponse {
  media: MediaHubMediaItem[];
  links: MediaHubLinkItem[];
  files: MediaHubFileItem[];
}

export interface MediaHubPage extends MediaHubResponse {
  nextCursor: string | null;
  hasAny: boolean;
}

export type MediaHubChange =
  | { circleId: string; messageId?: string; channelId?: string }
  | { circleId: string; albumId: string; photoId?: string };

export interface MediaHubQuery {
  tab: 'media' | 'files' | 'links';
  q?: string;
  senderId?: string;
  from?: string;
  to?: string;
  fileType?: string;
}

export interface WheelOptionEntity {
  id: string;
  wheelId: string;
  optionLabel: string;
  color?: string | null;
}

export interface DecisionWheelEntity {
  id: string;
  circleId: string;
  title: string;
  createdById?: string | null;
  lastResult?: string | null;
  lastSpunAt?: string | null;
  soundEnabled?: boolean;
  confettiEnabled?: boolean;
  initialOptions?: string[];
  createdAt: string;
  options: WheelOptionEntity[];
  creator?: {
    id: string;
    userId: string;
    nickname?: string | null;
    user?: {
      id: string;
      email: string;
      profile?: {
        displayName: string;
        avatarUrl?: string | null;
      } | null;
    };
  } | null;
}

export interface CreateWheelInput {
  title?: string;
  options: {
    optionLabel: string;
    color?: string;
  }[];
  soundEnabled?: boolean;
  confettiEnabled?: boolean;
  initialOptions?: string[];
}

export interface UpdateWheelInput {
  title?: string;
  options?: {
    optionLabel: string;
    color?: string;
  }[];
  soundEnabled?: boolean;
  confettiEnabled?: boolean;
  initialOptions?: string[];
}

export interface WheelFolderSnapshotItem {
  id?: string;
  title: string;
  options: {
    optionLabel: string;
    color?: string;
  }[];
  soundEnabled?: boolean;
  confettiEnabled?: boolean;
  initialOptions?: string[];
  lastResult?: string | null;
  lastSpunAt?: string | null;
}

export interface WheelFolderEntity {
  id: string;
  circleId: string;
  name: string;
  data: WheelFolderSnapshotItem[];
  createdById?: string | null;
  createdAt: string;
  updatedAt: string;
  creator?: {
    id: string;
    userId: string;
    nickname?: string | null;
    user?: {
      id: string;
      email: string;
      profile?: {
        displayName: string;
        avatarUrl?: string | null;
      } | null;
    };
  } | null;
}

export interface CreateWheelFolderInput {
  name: string;
  data?: WheelFolderSnapshotItem[];
}

export interface UpdateWheelFolderInput {
  name?: string;
  data?: WheelFolderSnapshotItem[];
}

export interface LiveWheelParticipant {
  userId: string;
  displayName: string;
  avatarUrl?: string | null;
  joinedAt?: string;
}

export interface LiveWheelItem {
  wheelId: string;
  wheelTitle: string;
  options: { optionLabel: string; color: string }[];
  winningIndex: number;
  winningOption?: { optionLabel: string; color: string } | null;
  initialOptions?: string[];
}

export interface LiveWheelSession {
  id: string;
  circleId: string;
  creatorId?: string;
  channelId?: string;
  wheelId?: string;
  wheelTitle: string;
  options: { optionLabel: string; color: string }[];
  winningIndex: number;
  winningOption?: { optionLabel: string; color: string } | null;
  startedAt: number; // timestamp in ms
  durationMs: number;
  stageStatus?: 'idle' | 'spinning' | 'finished';
  wheels?: LiveWheelItem[];
  participants?: LiveWheelParticipant[];
  spunBy: {
    userId: string;
    displayName: string;
    avatarUrl?: string | null;
  };
  messageId?: string;
  allowMembersToEdit?: boolean;
  resultsHistory?: string[];
  sentResultsCount?: number;
}

export interface UpdateLiveWheelSettingsInput {
  allowMembersToEdit?: boolean;
  newHostUserId?: string;
}

export interface LiveWheelMessagePayload {
  type: 'LIVE_WHEEL';
  sessionId: string;
  circleId: string;
  channelId?: string;
  wheelTitle: string;
  creatorId: string;
  creatorName: string;
  creatorAvatar?: string | null;
  participants: LiveWheelParticipant[];
  stageStatus: 'idle' | 'spinning' | 'finished' | 'shared';
  startedAt: number;
  allowMembersToEdit?: boolean;
  results?: { wheelTitle: string; winner: string }[];
}

export interface CreateLiveStageInput {
  channelId?: string;
}

export interface LiveSpinWheelInput {
  wheelId?: string;
  title?: string;
  options?: string[];
  channelId?: string;
  isAll?: boolean;
}

export interface LiveRemoveResultInput {
  wheelId?: string;
  optionLabel?: string;
  removeAll?: boolean;
}

export interface CloseLiveStageInput {
  results?: { wheelTitle: string; winner: string }[];
}

export interface SpinWheelResult {
  wheelId: string;
  selectedOption: WheelOptionEntity;
  selectedOptionIndex?: number;
  spunAt: string;
}

export interface AnonymousPostReactionSummary {
  emoji: string;
  count: number;
  userReacted?: boolean;
}

export interface AnonymousPostEntity {
  id: string;
  circleId: string;
  content: string;
  cardTheme?: string | null;
  postedAt: string;
  reactions?: AnonymousPostReactionSummary[];
  reactors?: { id: string; emoji: string; name?: string; avatarUrl: string | null }[];
}

export interface AnonymousPostPage {
  items: AnonymousPostEntity[];
  nextCursor: string | null;
}

export interface ReactAnonymousPostInput {
  emoji: string;
}

export interface WheelSpunSocketPayload {
  wheelId: string;
  circleId: string;
  selectedOption: WheelOptionEntity;
  spunAt: string;
  spunBy?: {
    userId: string;
    displayName: string;
  };
}

export interface AnonymousPostReactionSocketPayload {
  postId: string;
  circleId: string;
  userId: string;
  reactions: { emoji: string; count: number }[];
  toggledEmoji: string;
  action: 'ADDED' | 'REMOVED';
}

export interface AnonymousPostReactionResult {
  postId: string;
  myReactions: AnonymousPostReactionSummary[];
  reactors: NonNullable<AnonymousPostEntity['reactors']>;
}

export interface CreateAnonymousPostInput {
  content: string;
  cardTheme?: string;
}

export enum CalendarEventType {
  EVENT = 'EVENT',
  REMINDER = 'REMINDER',
  ANNIVERSARY = 'ANNIVERSARY',
}

export interface CalendarEventEntity {
  id: string;
  circleId: string;
  createdById: string;
  eventType?: CalendarEventType;
  eventTitle: string;
  description?: string | null;
  location?: string | null;
  startTime: string;
  endTime?: string | null;
  reminderTime?: string | null;
  isAllDay?: boolean;
  isCancelled?: boolean;
  createdAt: string;
  creator?: {
    id: string;
    userId: string;
    nickname?: string | null;
    user?: {
      id: string;
      email: string;
      profile?: {
        displayName: string;
        avatarUrl?: string | null;
      } | null;
    };
  };
  rsvps?: CalendarEventRsvpEntity[];
  activity?: CollabActivityEntry[];
}

export interface CreateCalendarEventInput {
  eventType?: CalendarEventType;
  eventTitle: string;
  description?: string;
  location?: string;
  startTime: string;
  endTime?: string;
  reminderTime?: string | null;
  isAllDay?: boolean;
}

export interface UpdateCalendarEventInput {
  eventTitle?: string;
  description?: string;
  location?: string;
  startTime?: string;
  endTime?: string;
  reminderTime?: string | null;
  isAllDay?: boolean;
  isCancelled?: boolean;
}

// ======================================================================
// COLLAB ACTIVITY LOG CONTRACTS (issue #148)
// Append-only, per-action change log for collaboration entities shared
// into chat. One entry per action; never collapsed per actor.
// ======================================================================
export type CollabActivityEntityType = 'POLL' | 'CALENDAR_EVENT' | 'PLANNING_SHEET';

export type CollabActivityAction =
  | 'POLL_VOTED'
  | 'POLL_DEADLINE_CHANGED'
  | 'EVENT_RSVP'
  | 'SHEET_SHARED'
  | 'SHEET_CELL_UPDATED'
  | 'SHEET_ROW_ADDED'
  | 'SHEET_ROW_DELETED'
  | 'SHEET_RENAMED';

export interface CollabActivityEntry {
  id: string;
  entityType: CollabActivityEntityType;
  entityId: string;
  actorUserId?: string | null;
  actorName?: string | null;
  action: CollabActivityAction;
  detail?: Record<string, unknown> | null;
  createdAt: string;
}

export interface CalendarEventMessagePayload {
  type: 'CALENDAR_EVENT';
  action: 'CREATED' | 'UPDATED' | 'CANCELLED' | 'DELETED' | 'RSVP_UPDATED' | 'REMINDER';
  latestAction?: 'CREATED' | 'UPDATED' | 'CANCELLED' | 'DELETED' | 'RSVP_UPDATED' | 'REMINDER';
  eventId: string;
  eventType?: CalendarEventType;
  eventTitle: string;
  description?: string | null;
  location?: string | null;
  startTime: string;
  endTime?: string | null;
  reminderTime?: string | null;
  isAllDay?: boolean;
  isCancelled?: boolean;
  creatorName: string;
  lastActorName?: string;
  lastActorUserId?: string;
  lastRsvpStatus?: EventRsvpStatus;
  rsvps?: {
    yesCount: number;
    noCount: number;
    maybeCount: number;
    userRsvps: {
      userId: string;
      status: EventRsvpStatus;
      displayName: string;
      avatarUrl?: string | null;
    }[];
  };
  activity?: CollabActivityEntry[];
}

export enum EventRsvpStatus {
  YES = 'YES',
  NO = 'NO',
  MAYBE = 'MAYBE',
}

export interface CalendarEventRsvpEntity {
  id: string;
  eventId: string;
  userId: string;
  occurrenceDate?: string;
  status: EventRsvpStatus;
  createdAt: string;
  updatedAt: string;
  user?: {
    id: string;
    email: string;
    profile?: {
      displayName: string;
      handle?: string | null;
      fullName?: string | null;
      avatarUrl?: string | null;
    } | null;
  };
}

export interface RespondEventRsvpInput {
  status: EventRsvpStatus;
  occurrenceDate?: string;
}

// ======================================================================// 7. COLLABORATIVE PLANNING SHEET CONTRACTS (UC18)
// ======================================================================
export interface SheetCellEntity {
  id: string;
  rowId: string;
  columnId: string;
  cellValue: string;
  lastEditedById?: string | null;
  updatedAt: string;
  lastEditedBy?: {
    id: string;
    userId: string;
    nickname?: string | null;
    user?: {
      profile?: {
        displayName: string;
        avatarUrl?: string | null;
      } | null;
    };
  } | null;
}

export interface SheetColumnEntity {
  id: string;
  sheetId: string;
  columnIndex: number;
  columnTitle: string;
  columnType?: string;
  columnConfig?: Record<string, unknown> | null;
  createdAt: string;
}

export interface SheetRowEntity {
  id: string;
  sheetId: string;
  rowIndex: number;
  createdAt: string;
  cells: SheetCellEntity[];
}

export interface PlanningSheetEntity {
  id: string;
  circleId: string;
  createdById: string;
  title: string;
  templateType?: string;
  metadata?: Record<string, unknown> | null;
  activity?: CollabActivityEntry[];
  createdAt: string;
  updatedAt: string;
  columns: SheetColumnEntity[];
  rows: SheetRowEntity[];
  creator?: {
    id: string;
    userId: string;
    nickname?: string | null;
    user?: {
      email: string;
      profile?: {
        displayName: string;
        avatarUrl?: string | null;
      } | null;
    };
  };
}

export interface CreatePlanningSheetInput {
  title: string;
  templateType?: string;
  locale?: 'vi' | 'en';
  columns?: Array<string | { columnTitle: string; columnType?: string; columnConfig?: Record<string, unknown> }>;
  initialRows?: Array<Record<string | number, string>>;
  initialRowCount?: number;
  metadata?: Record<string, unknown>;
}

export interface UpdatePlanningSheetInput {
  title?: string;
  metadata?: Record<string, unknown>;
}

export interface AddSheetColumnInput {
  columnTitle: string;
  columnType?: string;
  columnConfig?: Record<string, unknown>;
}

export interface UpdateSheetColumnInput {
  columnTitle?: string;
  columnType?: string;
  columnConfig?: Record<string, unknown>;
}

export interface ReorderSheetColumnsInput {
  /** Column ids in their new order; must contain every column of the sheet exactly once. */
  columnIds: string[];
}

export interface AddSheetRowInput {
  cellValues?: Record<string, string>; // columnId -> cellValue
}

export interface UpdateSheetCellInput {
  cellValue: string;
}

export interface PlanningSheetMessagePayload {
  type: 'PLANNING_SHEET';
  sheetId: string;
  title: string;
  templateType: string;
  summaryText: string;
  completionPercent?: number;
  totalVnd?: number;
  splitPerPerson?: number;
  completedItems?: number;
  totalItems?: number;
}

// ======================================================================// 8. LIVE LOCATION SHARING CONTRACTS (UC19)
// ======================================================================
export interface LiveLocationEntity {
  id: string;
  circleId: string;
  memberId: string;
  latitude: number;
  longitude: number;
  shareDuration: number; // in minutes (15, 30, 60)
  expiresAt: string;
  isActive: boolean;
  updatedAt: string;
  member?: {
    id: string;
    userId: string;
    nickname?: string | null;
    user?: {
      id: string;
      email: string;
      profile?: {
        displayName: string;
        avatarUrl?: string | null;
      } | null;
    };
  };
}

export interface StartLiveLocationInput {
  latitude: number;
  longitude: number;
  shareDuration: number; // 15 | 30 | 60
}

export interface UpdateLiveLocationInput {
  latitude: number;
  longitude: number;
}

// ======================================================================// 9. GROUP POLL CONTRACTS (UC15)
// ======================================================================
export interface PollVoteEntity {
  id: string;
  pollId: string;
  optionId: string;
  memberId: string;
  votedAt: string;
  member?: {
    id: string;
    userId: string;
    nickname?: string | null;
    user?: {
      profile?: {
        displayName: string;
        avatarUrl?: string | null;
      } | null;
    };
  };
}

export interface PollOptionEntity {
  id: string;
  pollId: string;
  optionText: string;
  orderIndex: number;
  voteCount: number;
  percentage: number;
  votes?: PollVoteEntity[];
}

export interface GroupPollEntity {
  id: string;
  circleId: string;
  createdById?: string | null;
  question: string;
  isMultipleChoice?: boolean;
  isAnonymous?: boolean;
  deadline?: string | null;
  isClosed: boolean;
  createdAt: string;
  options: PollOptionEntity[];
  totalVotes: number;
  canManage?: boolean;
  deadlineChanges?: { changedAt: string; deadline: string | null }[] | null;
  activity?: CollabActivityEntry[];
  userVotedOptionId?: string | null;
  userVotedOptionIds?: string[];
  creator?: {
    id: string;
    userId: string;
    nickname?: string | null;
    user?: {
      email: string;
      profile?: {
        displayName: string;
        avatarUrl?: string | null;
      } | null;
    };
  } | null;
}

export interface CreatePollInput {
  question: string;
  options: string[];
  deadline?: string;
  isMultipleChoice?: boolean;
  isAnonymous?: boolean;
}

export interface UpdatePollInput {
  isMultipleChoice?: boolean;
  question?: string;
  options?: string[];
  deadline?: string | null;
}

export interface VotePollInput {
  optionId?: string;
  optionIds?: string[];
}

export interface AddPollOptionInput {
  optionText: string;
}

export interface CircleMeetingPointEntity {
  id: string;
  circleId: string;
  title: string;
  latitude: number;
  longitude: number;
  address?: string | null;
  updatedById?: string | null;
  updatedAt: string;
  createdAt: string;
}

export interface SetMeetingPointInput {
  title: string;
  latitude: number;
  longitude: number;
  address?: string;
}

export type ClearChatMode = 'FOR_ME' | 'EVERYONE';

export interface ClearChatResult {
  channelId: string;
  mode: ClearChatMode;
  clearedAt: string;
}

// =============================================================================
// NOTIFICATION & DEVICE TOKENS DOMAIN
// =============================================================================

export enum NotificationType {
  CIRCLE_INVITE = 'CIRCLE_INVITE',
  CIRCLE_JOIN_REQUEST = 'CIRCLE_JOIN_REQUEST',
  CIRCLE_JOIN_APPROVED = 'CIRCLE_JOIN_APPROVED',
  CIRCLE_MEMBER_REMOVED = 'CIRCLE_MEMBER_REMOVED',
  CIRCLE_MEMBER_LEFT = 'CIRCLE_MEMBER_LEFT',
  CHAT_MESSAGE = 'CHAT_MESSAGE',
  CALENDAR_EVENT = 'CALENDAR_EVENT',
  CALENDAR_CHANGED = 'CALENDAR_CHANGED',
  CALENDAR_CANCELLED = 'CALENDAR_CANCELLED',
  CALENDAR_REMINDER = 'CALENDAR_REMINDER',
  POLL_NEW = 'POLL_NEW',
  POLL_CLOSED = 'POLL_CLOSED',
  MOMENT_NEW = 'MOMENT_NEW',
  CALL_MISSED = 'CALL_MISSED',
  SYSTEM = 'SYSTEM',
}

export type CircleNotificationLevel = 'ALL' | 'MENTIONS' | 'NONE';
export type CircleMuteDuration = '15m' | '1h' | '8h' | '24h' | 'forever';

export interface CircleNotificationSettings {
  notificationLevel: CircleNotificationLevel;
  mutedUntil: string | null;
  muteCalls: boolean;
  showTypingIndicator: boolean;
}

export interface UpdateCircleNotificationSettingsInput {
  notificationLevel?: CircleNotificationLevel;
  mute?: CircleMuteDuration | null;
  muteCalls?: boolean;
  showTypingIndicator?: boolean;
}

export type DevicePlatform = 'IOS' | 'ANDROID' | 'WEB';
export type DeviceTokenStatus = 'ACTIVE' | 'INVALID';

export interface NotificationEntity {
  id: string;
  userId: string;
  title: string;
  content: string;
  type: NotificationType | string;
  targetType?: string | null;
  targetId?: string | null;
  deepLink?: string | null;
  metadata?: Record<string, any> | null;
  isRead: boolean;
  readAt?: string | null;
  createdAt: string;
}

export interface NotificationUnreadCountResponse {
  unreadCount: number;
}

export interface RegisterDeviceTokenInput {
  token: string;
  deviceId: string;
  platform: DevicePlatform;
}

export interface DeviceTokenEntity {
  id: string;
  userId: string;
  deviceId: string;
  platform: DevicePlatform;
  token: string;
  status: DeviceTokenStatus;
  lastSeenAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationSocketNewPayload {
  notification: NotificationEntity;
  unreadCount: number;
}

export interface NotificationSocketCountPayload {
  unreadCount: number;
}

export type SupportKind = 'HELP' | 'FEEDBACK';
export type SupportStatus = 'OPEN' | 'WAITING_USER' | 'RESOLVED';
export interface SupportCaseSummary {
  id: string;
  kind: SupportKind;
  status: SupportStatus;
  subject: string;
  createdAt: string;
  updatedAt: string;
}
export interface SupportConversation extends SupportCaseSummary {
  userId?: string;
  assigneeId?: string | null;
  messages: { id: string; body: string; staff: boolean; createdAt: string; actorId?: string }[];
  hasOlder: boolean;
}
export interface SupportDirectory {
  items: SupportCaseSummary[];
  hasNext: boolean;
}

export type ModerationKind = 'MESSAGE' | 'MOMENT' | 'USER' | 'CIRCLE';
export type ModerationStatus = 'OPEN' | 'REVIEWING' | 'NEEDS_EVIDENCE' | 'RESOLVED' | 'DISMISSED';
export type ModerationReason = 'HARASSMENT' | 'THREAT' | 'SPAM' | 'PRIVACY' | 'OTHER';
export interface ReportTarget { kind: ModerationKind; circleId: string; targetId: string }
export interface ReportEvidence { id: string; content?: string | null; mediaUrl?: string | null; fileName?: string | null; createdAt?: string }
export interface ReportPreview { snapshot: ReportEvidence; nearby: ReportEvidence[]; fingerprint: string }
export interface ModerationSummary { id: string; kind: ModerationKind; status: ModerationStatus; createdAt: string; closedAt?: string | null; circleId?: string; _count?: { reports: number }; urgent?: boolean }
