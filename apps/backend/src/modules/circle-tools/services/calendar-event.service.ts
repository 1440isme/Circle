import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  Inject,
  Optional,
  forwardRef,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service';
import { CreateCalendarEventDto, UpdateCalendarEventDto, RespondEventRsvpDto } from '../dto/circle-tools.dto';
import { CalendarEventMessagePayload, MessageEntity } from '@circle/types';
import {
  parseEventRecurrence,
  isEventCancelledOnDate,
  parseDateKey,
  toVnDateKey,
} from '@circle/shared';
import { ChatGateway } from '../../chat/chat.gateway';
import {
  CircleToolsSupportService,
  PUBLIC_TOOL_USER_SELECT,
  CIRCLE_MEMBER_USER_SELECT,
  INTERNAL_CHAT_USER_SELECT,
} from './circle-tools-support.service';

@Injectable()
export class CalendarEventService {
  private readonly logger = new Logger(CalendarEventService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly support: CircleToolsSupportService,
    @Optional()
    @Inject(forwardRef(() => ChatGateway))
    private readonly chatGateway?: ChatGateway,
  ) {}

  private static readonly CALENDAR_EVENT_INCLUDE = {
    creator: {
      include: {
        user: { select: PUBLIC_TOOL_USER_SELECT },
      },
    },
    rsvps: {
      include: {
        user: { select: PUBLIC_TOOL_USER_SELECT },
      },
    },
  } as const;

  private assertCalendarEventEditor(
    event: { createdById: string },
    member: { id: string; role: string },
    forbiddenMessage: string,
  ) {
    if (event.createdById !== member.id && member.role !== 'OWNER') {
      throw new ForbiddenException(forbiddenMessage);
    }
  }

  async getCalendarEvents(circleId: string, userId: string, month?: number, year?: number) {
    await this.support.getMemberOrThrow(circleId, userId);

    let dateFilter: any = {};
    if (month && year) {
      const startDate = new Date(Date.UTC(year, month - 1, 1));
      const endDate = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));
      dateFilter = {
        OR: [
          // Sự kiện bắt đầu trong tháng
          {
            startTime: {
              gte: startDate,
              lte: endDate,
            },
          },
          // Sự kiện bắt đầu trước tháng này nhưng kết thúc trong hoặc sau tháng này (kéo dài nhiều ngày)
          {
            startTime: { lte: endDate },
            endTime: { gte: startDate },
          },
          // Sự kiện có cấu hình lặp lại bắt đầu trước hoặc trong tháng
          {
            startTime: { lte: endDate },
            description: { contains: '[RECURRENCE:' },
          },
        ],
      };
    }

    return this.prisma.calendarEvent.findMany({
      where: {
        circleId,
        ...dateFilter,
      },
      include: CalendarEventService.CALENDAR_EVENT_INCLUDE,
      orderBy: { startTime: 'asc' },
      take: 500,
    });
  }

  private getOccurrenceStartMs(
    event: { startTime: Date; description?: string | null },
    occurrenceDate: string,
  ): number {
    const { recurrenceConfig } = parseEventRecurrence(event.description);
    const ex = recurrenceConfig?.exceptions?.[occurrenceDate];
    if (ex?.startTime) {
      const exTime = new Date(ex.startTime).getTime();
      if (!Number.isNaN(exTime)) return exTime;
    }
    const baseVn = new Date(event.startTime.getTime() + 7 * 60 * 60 * 1000);
    const [y = 1970, m = 1, d = 1] = occurrenceDate.split('-').map(Number);
    return (
      Date.UTC(
        y,
        m - 1,
        d,
        baseVn.getUTCHours(),
        baseVn.getUTCMinutes(),
        baseVn.getUTCSeconds(),
        baseVn.getUTCMilliseconds(),
      ) -
      7 * 60 * 60 * 1000
    );
  }

  private getOccurrenceEndMs(
    event: { startTime: Date; endTime?: Date | null; description?: string | null },
    occurrenceDate: string,
  ): number {
    const { recurrenceConfig } = parseEventRecurrence(event.description);
    const ex = recurrenceConfig?.exceptions?.[occurrenceDate];
    if (ex?.endTime) {
      const exEnd = new Date(ex.endTime).getTime();
      if (!Number.isNaN(exEnd)) return exEnd;
    }
    const occStartMs = this.getOccurrenceStartMs(event, occurrenceDate);
    if (!event.endTime) {
      return occStartMs;
    }
    const durationMs = Math.max(0, new Date(event.endTime).getTime() - new Date(event.startTime).getTime());
    return occStartMs + durationMs;
  }

  async createCalendarEvent(circleId: string, userId: string, dto: CreateCalendarEventDto) {
    const member = await this.support.getMemberOrThrow(circleId, userId);
    const eventType = (dto.eventType || 'EVENT') as 'EVENT' | 'REMINDER' | 'ANNIVERSARY';

    const start = new Date(dto.startTime);
    if (Number.isNaN(start.getTime())) {
      throw new BadRequestException('Thời gian bắt đầu không hợp lệ');
    }

    let finalStart = start;
    let end: Date | null = null;
    let finalReminder: Date | null = null;
    if (dto.reminderTime) {
      const parsedReminder = new Date(dto.reminderTime);
      if (Number.isNaN(parsedReminder.getTime())) {
        throw new BadRequestException('Thời gian nhắc nhở không hợp lệ');
      }
      finalReminder = parsedReminder;
    }
    let finalLocation: string | null = dto.location?.trim() || null;
    let finalIsAllDay = Boolean(dto.isAllDay);

    if (eventType === 'REMINDER') {
      if (finalStart.getTime() <= Date.now()) {
        throw new BadRequestException('Lịch nhắc chỉ được tạo với thời điểm trong tương lai');
      }
      end = null;
      finalIsAllDay = false;
    } else if (eventType === 'ANNIVERSARY') {
      finalIsAllDay = dto.isAllDay !== undefined ? Boolean(dto.isAllDay) : true;
      if (dto.endTime) {
        end = new Date(dto.endTime);
        if (Number.isNaN(end.getTime())) {
          throw new BadRequestException('Thời gian kết thúc không hợp lệ');
        }
        if (end.getTime() <= finalStart.getTime()) {
          throw new BadRequestException('Thời gian kết thúc phải lớn hơn thời gian bắt đầu');
        }
      }
    } else {
      if (finalStart.getTime() <= Date.now()) {
        throw new BadRequestException('Sự kiện chỉ được tạo với thời gian trong tương lai');
      }
      if (dto.endTime) {
        end = new Date(dto.endTime);
        if (Number.isNaN(end.getTime())) {
          throw new BadRequestException('Thời gian kết thúc không hợp lệ');
        }
        if (end.getTime() <= finalStart.getTime()) {
          throw new BadRequestException('Thời gian kết thúc phải lớn hơn thời gian bắt đầu');
        }
      }
    }

    const startOccKey = toVnDateKey(finalStart);

    const createdEvent = await this.prisma.calendarEvent.create({
      data: {
        circleId,
        createdById: member.id,
        eventType: eventType as any,
        eventTitle: dto.eventTitle.trim(),
        description: dto.description?.trim(),
        location: finalLocation,
        startTime: finalStart,
        endTime: end,
        reminderTime: finalReminder,
        isAllDay: finalIsAllDay,
        ...(eventType === 'EVENT'
          ? {
              rsvps: {
                create: {
                  userId,
                  occurrenceDate: startOccKey,
                  status: 'YES',
                },
              },
            }
          : {}),
      },
      include: CalendarEventService.CALENDAR_EVENT_INCLUDE,
    });

    await this.broadcastCalendarEventMessage(circleId, member, createdEvent, 'CREATED');
    this.chatGateway?.broadcastCalendarEventChanged?.(circleId, {
      eventId: createdEvent.id,
      circleId,
      action: 'CREATED',
    });

    return createdEvent;
  }

  async updateCalendarEvent(
    circleId: string,
    eventId: string,
    userId: string,
    dto: UpdateCalendarEventDto,
  ) {
    const member = await this.support.getMemberOrThrow(circleId, userId);

    const event = await this.prisma.calendarEvent.findFirst({
      where: { id: eventId, circleId },
    });

    if (!event) {
      throw new NotFoundException('Không tìm thấy sự kiện');
    }

    this.assertCalendarEventEditor(
      event,
      member,
      'Chỉ người tạo hoặc chủ vòng tròn mới có quyền sửa sự kiện',
    );

    const eventType = event.eventType || 'EVENT';

    if (eventType !== 'EVENT' && dto.isCancelled === true) {
      throw new BadRequestException('Loại lịch này không hỗ trợ thao tác hủy');
    }

    if (dto.startTime) {
      const start = new Date(dto.startTime);
      if (Number.isNaN(start.getTime())) {
        throw new BadRequestException('Thời gian bắt đầu không hợp lệ');
      }
    }

    if (dto.reminderTime) {
      const rem = new Date(dto.reminderTime);
      if (Number.isNaN(rem.getTime())) {
        throw new BadRequestException('Thời gian nhắc nhở không hợp lệ');
      }
    }

    let effectiveStart = dto.startTime ? new Date(dto.startTime) : event.startTime;
    let effectiveEnd =
      dto.endTime !== undefined
        ? dto.endTime
          ? new Date(dto.endTime)
          : null
        : event.endTime;
    let effectiveReminder =
      dto.reminderTime !== undefined
        ? dto.reminderTime
          ? new Date(dto.reminderTime)
          : null
        : event.reminderTime;
    let effectiveLocation = dto.location !== undefined ? dto.location.trim() : event.location;
    let effectiveIsAllDay =
      dto.isAllDay !== undefined ? Boolean(dto.isAllDay) : Boolean((event as any).isAllDay);

    if (eventType === 'REMINDER') {
      if (dto.startTime !== undefined && effectiveStart.getTime() !== event.startTime.getTime() && effectiveStart.getTime() <= Date.now()) {
        throw new BadRequestException('Thời điểm nhắc phải ở trong tương lai');
      }
      effectiveEnd = null;
      effectiveIsAllDay = false;
    } else if (eventType === 'ANNIVERSARY') {
      effectiveIsAllDay = dto.isAllDay !== undefined ? Boolean(dto.isAllDay) : Boolean((event as any).isAllDay);
      if (effectiveEnd) {
        if (Number.isNaN(effectiveEnd.getTime())) {
          throw new BadRequestException('Thời gian kết thúc không hợp lệ');
        }
        if (effectiveEnd.getTime() <= effectiveStart.getTime()) {
          throw new BadRequestException('Thời gian kết thúc phải lớn hơn thời gian bắt đầu');
        }
      }
    } else {
      const oldRecurrence = parseEventRecurrence(event.description).recurrenceConfig;
      const isRecurring = Boolean(oldRecurrence && oldRecurrence.frequency !== 'none');
      const isTimeChanging =
        (dto.startTime !== undefined && effectiveStart.getTime() !== event.startTime.getTime()) ||
        (dto.endTime !== undefined &&
          (effectiveEnd?.getTime() || null) !== (event.endTime?.getTime() || null));

      const eventEndMs = event.endTime ? event.endTime.getTime() : event.startTime.getTime();
      if (!isRecurring && event.startTime.getTime() <= Date.now() && isTimeChanging) {
        throw new BadRequestException('Sự kiện đã bắt đầu hoặc kết thúc, không thể thay đổi thời gian');
      }
      if (!isRecurring && eventEndMs <= Date.now() && dto.isCancelled !== undefined) {
        throw new BadRequestException('Sự kiện đã kết thúc, không thể hủy');
      }

      if (effectiveEnd) {
        if (Number.isNaN(effectiveEnd.getTime())) {
          throw new BadRequestException('Thời gian kết thúc không hợp lệ');
        }
        if (effectiveEnd.getTime() <= effectiveStart.getTime()) {
          throw new BadRequestException('Thời gian kết thúc phải lớn hơn thời gian bắt đầu');
        }
      }
    }

    const updatedEvent = await this.prisma.calendarEvent.update({
      where: { id: eventId },
      data: {
        eventTitle: dto.eventTitle ? dto.eventTitle.trim() : undefined,
        description: dto.description !== undefined ? dto.description.trim() : undefined,
        location: effectiveLocation,
        startTime: effectiveStart,
        endTime: effectiveEnd,
        reminderTime: effectiveReminder,
        isAllDay: effectiveIsAllDay,
        isCancelled: dto.isCancelled !== undefined ? dto.isCancelled : undefined,
      },
      include: CalendarEventService.CALENDAR_EVENT_INCLUDE,
    });

    // Clear stale reminder delivery records when reminderTime or startTime changes so updated reminders re-fire cleanly
    const reminderChanged =
      (effectiveReminder?.getTime() ?? null) !== (event.reminderTime?.getTime() ?? null);
    const startChangedForReminder = effectiveStart.getTime() !== event.startTime.getTime();
    if ((reminderChanged || startChangedForReminder) && this.prisma.calendarReminderDelivery?.deleteMany) {
      await this.prisma.calendarReminderDelivery.deleteMany({
        where: { eventId },
      });
    }

    // Reset RSVPs for affected upcoming occurrences when an upcoming Event's date/time or recurrence changes
    if (eventType === 'EVENT' && this.prisma.calendarEventRsvp?.deleteMany) {
      const todayKey = toVnDateKey(new Date());
      const startChanged = effectiveStart.getTime() !== event.startTime.getTime();
      const endChanged = (effectiveEnd?.getTime() || null) !== (event.endTime?.getTime() || null);
      const oldRec = parseEventRecurrence(event.description).recurrenceConfig;
      const newRec = parseEventRecurrence(updatedEvent.description).recurrenceConfig;

      const coreRuleChanged =
        (oldRec?.frequency || 'none') !== (newRec?.frequency || 'none') ||
        (oldRec?.interval || 1) !== (newRec?.interval || 1) ||
        JSON.stringify(oldRec?.weeklyDays || []) !== JSON.stringify(newRec?.weeklyDays || []) ||
        (oldRec?.monthlyType || '') !== (newRec?.monthlyType || '') ||
        (oldRec?.monthlyDay || 0) !== (newRec?.monthlyDay || 0) ||
        (oldRec?.monthlyNthOrder || '') !== (newRec?.monthlyNthOrder || '') ||
        (oldRec?.monthlyNthWeekday || 0) !== (newRec?.monthlyNthWeekday || 0) ||
        (oldRec?.yearlyType || '') !== (newRec?.yearlyType || '') ||
        (oldRec?.yearlyDay || 0) !== (newRec?.yearlyDay || 0) ||
        (oldRec?.yearlyMonth || 0) !== (newRec?.yearlyMonth || 0) ||
        (oldRec?.endType || '') !== (newRec?.endType || '') ||
        (oldRec?.endDate ? new Date(oldRec.endDate).toISOString() : '') !==
          (newRec?.endDate ? new Date(newRec.endDate).toISOString() : '');

      if (startChanged || endChanged || coreRuleChanged) {
        await this.prisma.calendarEventRsvp.deleteMany({
          where: {
            eventId,
            OR: [{ occurrenceDate: { gte: todayKey } }, { occurrenceDate: '' }],
          },
        });
      } else {
        // Check if a stage was added/changed (this and following)
        const oldStages = oldRec?.stages || [];
        const newStages = newRec?.stages || [];
        if (JSON.stringify(oldStages) !== JSON.stringify(newStages) && newStages.length > 0) {
          const latestStage = newStages[newStages.length - 1];
          const splitKey = latestStage?.startDate || todayKey;
          const resetFromKey = splitKey >= todayKey ? splitKey : todayKey;
          await this.prisma.calendarEventRsvp.deleteMany({
            where: {
              eventId,
              occurrenceDate: { gte: resetFromKey },
            },
          });
        } else {
          // Check individual occurrence exceptions whose date/time changed
          const oldExceptions = oldRec?.exceptions || {};
          const newExceptions = newRec?.exceptions || {};
          const changedOccKeys: string[] = [];
          for (const [k, ex] of Object.entries(newExceptions)) {
            const prevEx = oldExceptions[k];
            if (
              k >= todayKey &&
              (!prevEx ||
                prevEx.date !== ex.date ||
                prevEx.startTime !== ex.startTime ||
                prevEx.endTime !== ex.endTime)
            ) {
              changedOccKeys.push(k);
            }
          }
          if (changedOccKeys.length > 0) {
            await this.prisma.calendarEventRsvp.deleteMany({
              where: {
                eventId,
                occurrenceDate: { in: changedOccKeys },
              },
            });
          }
        }
      }
    }

    const refreshedEvent =
      (await this.prisma.calendarEvent.findUnique({
        where: { id: eventId },
        include: CalendarEventService.CALENDAR_EVENT_INCLUDE,
      })) || updatedEvent;

    await this.broadcastCalendarEventMessage(circleId, member, refreshedEvent, 'UPDATED');
    this.chatGateway?.broadcastCalendarEventChanged?.(circleId, {
      eventId: refreshedEvent.id,
      circleId,
      action: 'UPDATED',
    });

    return refreshedEvent;
  }

  async cancelCalendarEvent(circleId: string, eventId: string, userId: string) {
    const member = await this.support.getMemberOrThrow(circleId, userId);

    const event = await this.prisma.calendarEvent.findFirst({
      where: { id: eventId, circleId },
      include: CalendarEventService.CALENDAR_EVENT_INCLUDE,
    });

    if (!event) {
      throw new NotFoundException('Không tìm thấy sự kiện');
    }

    const eventType = event.eventType || 'EVENT';
    if (eventType !== 'EVENT') {
      throw new BadRequestException('Chỉ áp dụng thao tác hủy cho Sự kiện');
    }

    this.assertCalendarEventEditor(
      event,
      member,
      'Chỉ người tạo hoặc chủ vòng tròn mới có quyền hủy sự kiện',
    );

    if (event.isCancelled) {
      return event;
    }

    const { recurrenceConfig } = parseEventRecurrence(event.description);
    const isRecurring = Boolean(recurrenceConfig && recurrenceConfig.frequency !== 'none');
    const eventEndMs = event.endTime
      ? new Date(event.endTime).getTime()
      : new Date(event.startTime).getTime();
    if (!isRecurring && event.startTime && eventEndMs <= Date.now()) {
      throw new BadRequestException('Sự kiện đã kết thúc, không thể hủy');
    }

    const updatedEvent = await this.prisma.calendarEvent.update({
      where: { id: eventId },
      data: { isCancelled: true },
      include: CalendarEventService.CALENDAR_EVENT_INCLUDE,
    });

    // Broadcast cancellation announcement to circle chat
    await this.broadcastCalendarEventMessage(circleId, member, updatedEvent, 'CANCELLED');
    this.chatGateway?.broadcastCalendarEventChanged?.(circleId, {
      eventId: updatedEvent.id,
      circleId,
      action: 'CANCELLED',
    });

    return updatedEvent;
  }

  async deleteCalendarEvent(circleId: string, eventId: string, userId: string) {
    const member = await this.support.getMemberOrThrow(circleId, userId);

    const event = await this.prisma.calendarEvent.findFirst({
      where: { id: eventId, circleId },
      include: CalendarEventService.CALENDAR_EVENT_INCLUDE,
    });

    if (!event) {
      throw new NotFoundException('Không tìm thấy sự kiện');
    }

    this.assertCalendarEventEditor(
      event,
      member,
      'Chỉ người tạo hoặc chủ vòng tròn mới có quyền xóa sự kiện',
    );

    // Broadcast cancellation announcement to circle chat before deleting
    await this.broadcastCalendarEventMessage(circleId, member, event, 'DELETED');

    await this.prisma.calendarEvent.delete({
      where: { id: eventId },
    });

    this.chatGateway?.broadcastCalendarEventChanged?.(circleId, {
      eventId,
      circleId,
      action: 'DELETED',
    });

    return { success: true };
  }

  async getCalendarEventById(circleId: string, eventId: string, userId: string) {
    await this.support.getMemberOrThrow(circleId, userId);

    const event = await this.prisma.calendarEvent.findFirst({
      where: { id: eventId, circleId },
      include: CalendarEventService.CALENDAR_EVENT_INCLUDE,
    });

    if (!event) {
      throw new NotFoundException('Không tìm thấy sự kiện');
    }

    const activity = await this.support.getCollabActivity(circleId, 'CALENDAR_EVENT', eventId);
    return { ...event, activity };
  }

  async respondEventRsvp(
    circleId: string,
    eventId: string,
    userId: string,
    dto: RespondEventRsvpDto,
  ) {
    const member = await this.support.getMemberOrThrow(circleId, userId);

    const event = await this.prisma.calendarEvent.findFirst({
      where: { id: eventId, circleId },
    });

    if (!event) {
      throw new NotFoundException('Không tìm thấy sự kiện');
    }

    const eventType = event.eventType || 'EVENT';
    if (eventType !== 'EVENT') {
      throw new BadRequestException('Loại lịch này không hỗ trợ xác nhận tham gia');
    }

    if (event.isCancelled) {
      throw new BadRequestException('Sự kiện đã bị hủy, không thể xác nhận tham gia');
    }

    const { recurrenceConfig } = parseEventRecurrence(event.description);
    const isRecurring = Boolean(
      (recurrenceConfig && recurrenceConfig.frequency !== 'none') ||
      (recurrenceConfig?.stages && recurrenceConfig.stages.length > 0),
    );
    const occurrenceDate =
      isRecurring && dto.occurrenceDate && /^\d{4}-\d{2}-\d{2}$/.test(dto.occurrenceDate)
        ? dto.occurrenceDate
        : toVnDateKey(new Date(event.startTime));

    if (isEventCancelledOnDate(event as any, parseDateKey(occurrenceDate))) {
      throw new BadRequestException('Lần diễn ra này đã bị hủy, không thể xác nhận tham gia');
    }

    const occEndMs = this.getOccurrenceEndMs(event, occurrenceDate);
    if (occEndMs <= Date.now()) {
      throw new BadRequestException('Sự kiện đã kết thúc, không thể xác nhận tham gia');
    }

    const rsvp = await this.prisma.$transaction(async (tx) => {
      const existingRsvp = await tx.calendarEventRsvp.findUnique?.({
        where: {
          eventId_userId_occurrenceDate: {
            eventId,
            userId,
            occurrenceDate,
          },
        },
        select: { status: true },
      });

      const upserted = await tx.calendarEventRsvp.upsert({
        where: {
          eventId_userId_occurrenceDate: {
            eventId,
            userId,
            occurrenceDate,
          },
        },
        update: {
          status: dto.status,
        },
        create: {
          eventId,
          userId,
          occurrenceDate,
          status: dto.status,
        },
        include: {
          user: { select: CIRCLE_MEMBER_USER_SELECT },
        },
      });

      // Append-only activity log: one entry per RSVP action in the same DB
      // transaction, so changing status twice produces two entries (issue #148).
      if (!existingRsvp || existingRsvp.status !== dto.status) {
        await this.support.recordCollabActivity(tx, {
          circleId,
          entityType: 'CALENDAR_EVENT',
          entityId: eventId,
          actorUserId: userId,
          actorName:
            upserted.user?.profile?.displayName ||
            upserted.user?.email?.split('@')[0] ||
            'Thành viên',
          action: 'EVENT_RSVP',
          detail: { status: dto.status },
        });
      }

      return upserted;
    });

    const updatedEvent = await this.prisma.calendarEvent.findUnique({
      where: { id: eventId },
      include: CalendarEventService.CALENDAR_EVENT_INCLUDE,
    });

    if (updatedEvent) {
      const rsvpsBreakdown = this.computeRsvpBreakdown(updatedEvent.rsvps || [], occurrenceDate);
      this.chatGateway?.broadcastCalendarEventRsvp(circleId, {
        eventId,
        circleId,
        rsvp: {
          id: rsvp.id,
          eventId: rsvp.eventId,
          userId: rsvp.userId,
          occurrenceDate: rsvp.occurrenceDate,
          status: rsvp.status,
          createdAt: rsvp.createdAt.toISOString(),
          updatedAt: rsvp.updatedAt.toISOString(),
          user: rsvp.user
            ? {
                id: rsvp.user.id,
                email: rsvp.user.email,
                profile: rsvp.user.profile
                  ? {
                      displayName: rsvp.user.profile.displayName,
                      avatarUrl: rsvp.user.profile.avatarUrl,
                    }
                  : null,
              }
            : undefined,
        },
        rsvps: rsvpsBreakdown,
      });

      // "và chỉ cần thẻ sự kiện khi tạo hoặc nhắc thui":
      // Cập nhật số lượng vote trên thẻ gốc trong DB (giữ action: 'CREATED' để thẻ gốc vẫn là thẻ sự kiện đầy đủ),
      // đồng thời gửi 1 tin nhắn thông báo hệ thống mới (action: 'RSVP_UPDATED') vào chat
      try {
        const existingMessage = await this.prisma.message.findFirst({
          where: {
            channel: { circleId },
            deletedAt: null,
            content: {
              startsWith: '[CALENDAR_EVENT]:',
              contains: `"eventId":"${eventId}"`,
            },
            AND: [{ content: { contains: '"action":"CREATED"' } }],
          },
          orderBy: [{ sentAt: 'asc' }, { id: 'asc' }],
          include: { channel: true },
        });

        const defaultChannel = await this.prisma.channel.findFirst({
          where: { circleId },
          orderBy: { createdAt: 'asc' },
        });
        const channel = existingMessage?.channel || defaultChannel;

        if (channel) {
          const actorName =
            rsvp.user?.profile?.displayName || rsvp.user?.email?.split('@')[0] || 'Thành viên';

          let originalCard: CalendarEventMessagePayload | undefined;
          if (existingMessage?.content) {
            try {
              originalCard = JSON.parse(existingMessage.content.slice('[CALENDAR_EVENT]:'.length));
            } catch {
              // A malformed historical payload must not prevent the RSVP notice.
            }
          }

          if (
            existingMessage &&
            originalCard?.type === 'CALENDAR_EVENT' &&
            originalCard.eventId === eventId &&
            originalCard.action === 'CREATED'
          ) {
            const updatedCard = {
              ...originalCard,
              rsvps: rsvpsBreakdown,
              latestAction: 'RSVP_UPDATED',
              lastActorName: actorName,
              lastActorUserId: rsvp.userId,
              lastRsvpStatus: rsvp.status,
            };

            const newerCount = this.prisma.message.count
              ? await this.prisma.message.count({
                  where: {
                    channelId: channel.id,
                    deletedAt: null,
                    sentAt: { gt: existingMessage.sentAt },
                  },
                })
              : 0;

            if (newerCount > 0 && this.prisma.message.create && this.prisma.message.delete) {
              const hiddenPayload = { ...originalCard, latestAction: 'DELETED' };
              this.chatGateway?.broadcastMessageUpdated(
                channel.id,
                this.mapMessageToEntity({
                  ...existingMessage,
                  content: `[CALENDAR_EVENT]:${JSON.stringify(hiddenPayload)}`,
                }),
              );
              await this.prisma.message.delete({ where: { id: existingMessage.id } });

              const bumpedRaw = await this.prisma.message.create({
                data: {
                  channelId: channel.id,
                  memberId: member.id,
                  type: 'TEXT',
                  content: `[CALENDAR_EVENT]:${JSON.stringify(updatedCard)}`,
                },
                include: {
                  sender: {
                    include: {
                      user: { select: PUBLIC_TOOL_USER_SELECT },
                    },
                  },
                  reactions: true,
                  pinnedRecord: true,
                },
              });
              this.chatGateway?.broadcastNewMessage(channel.id, this.mapMessageToEntity(bumpedRaw));
            } else {
              const updatedRaw = await this.prisma.message.update({
                where: { id: existingMessage.id },
                data: {
                  content: `[CALENDAR_EVENT]:${JSON.stringify(updatedCard)}`,
                },
                include: {
                  sender: {
                    include: {
                      user: { select: PUBLIC_TOOL_USER_SELECT },
                    },
                  },
                  reactions: true,
                  pinnedRecord: true,
                },
              });

              this.chatGateway?.broadcastMessageUpdated(channel.id, this.mapMessageToEntity(updatedRaw));
            }
          }
          // Secondary RSVP activity is already recorded in collabActivityLog and rendered in the card footer;
          // do not insert a separate hidden RSVP_UPDATED message into the channel (prevents blank gaps in chat).
        }
      } catch (err: any) {
        this.logger.warn(`Failed to update calendar event message RSVP state: ${err?.message}`);
      }
    }

    return {
      ...rsvp,
      user: rsvp.user && {
        id: rsvp.user.id,
        profile: rsvp.user.profile && {
          displayName: rsvp.user.profile.displayName,
          avatarUrl: rsvp.user.profile.avatarUrl,
        },
      },
    };
  }

  async getUpcomingCalendarEvents(circleId: string, userId: string, limit = 20) {
    await this.support.getMemberOrThrow(circleId, userId);
    const now = new Date();

    return this.prisma.calendarEvent.findMany({
      where: {
        circleId,
        isCancelled: false,
        OR: [
          { startTime: { gte: now } },
          { endTime: { gte: now } },
          { description: { contains: '[RECURRENCE:' } },
        ],
      },
      orderBy: { startTime: 'asc' },
      take: limit,
      include: CalendarEventService.CALENDAR_EVENT_INCLUDE,
    });
  }

  async shareCalendarEventToChat(circleId: string, eventId: string, userId: string) {
    const member = await this.support.getMemberOrThrow(circleId, userId);

    const event = await this.prisma.calendarEvent.findFirst({
      where: { id: eventId, circleId },
      include: {
        creator: {
          include: {
            user: { select: INTERNAL_CHAT_USER_SELECT },
          },
        },
        rsvps: {
          include: {
            user: { select: INTERNAL_CHAT_USER_SELECT },
          },
        },
      },
    });

    if (!event) {
      throw new NotFoundException('Không tìm thấy sự kiện');
    }

    await this.broadcastCalendarEventMessage(circleId, member, event, 'CREATED');
    return { success: true };
  }

  private computeRsvpBreakdown(rsvps: any[], occurrenceDate?: string) {
    const filteredByOccurrence = occurrenceDate
      ? rsvps.filter((r) => !r.occurrenceDate || r.occurrenceDate === occurrenceDate)
      : rsvps;

    const latestByUser = new Map<string, any>();
    for (const r of filteredByOccurrence) {
      if (!r?.userId) continue;
      const existing = latestByUser.get(r.userId);
      if (!existing) {
        latestByUser.set(r.userId, r);
        continue;
      }
      const existingTime = existing.updatedAt ? new Date(existing.updatedAt).getTime() : 0;
      const nextTime = r.updatedAt ? new Date(r.updatedAt).getTime() : 0;
      if (nextTime >= existingTime) {
        latestByUser.set(r.userId, r);
      }
    }

    let yesCount = 0;
    let noCount = 0;
    let maybeCount = 0;

    const userRsvps = Array.from(latestByUser.values()).map((r) => {
      if (r.status === 'YES') yesCount++;
      else if (r.status === 'NO') noCount++;
      else if (r.status === 'MAYBE') maybeCount++;

      return {
        userId: r.userId,
        status: r.status,
        displayName:
          r.user?.profile?.displayName || r.user?.email?.split('@')[0] || 'Thành viên',
        avatarUrl: r.user?.profile?.avatarUrl || null,
      };
    });

    return {
      yesCount,
      noCount,
      maybeCount,
      userRsvps,
    };
  }

  private mapMessageToEntity(raw: any): MessageEntity {
    return {
      id: raw.id,
      channelId: raw.channelId,
      memberId: raw.memberId,
      type: raw.type as any,
      content: raw.content,
      fileUrl: raw.fileUrl,
      fileName: raw.fileName,
      fileSize: raw.fileSize,
      audioDuration: raw.audioDuration,
      replyToId: raw.replyToId,
      sentAt: raw.sentAt ? raw.sentAt.toISOString() : new Date().toISOString(),
      updatedAt: raw.updatedAt ? raw.updatedAt.toISOString() : new Date().toISOString(),
      sender: raw.sender
        ? {
            id: raw.sender.id,
            circleId: raw.sender.circleId,
            userId: raw.sender.userId,
            role: raw.sender.role as any,
            nickname: raw.sender.nickname,
            joinedAt: raw.sender?.joinedAt ? raw.sender.joinedAt.toISOString() : new Date().toISOString(),
            updatedAt: raw.sender?.updatedAt ? raw.sender.updatedAt.toISOString() : new Date().toISOString(),
            user: raw.sender.user
              ? {
                  id: raw.sender.user.id,
                  email: raw.sender.user.email,
                  isActivated: raw.sender.user.isActivated,
                  globalRole: raw.sender.user.globalRole as any,
                  createdAt: raw.sender.user.createdAt ? raw.sender.user.createdAt.toISOString() : new Date().toISOString(),
                  updatedAt: raw.sender.user.updatedAt ? raw.sender.user.updatedAt.toISOString() : new Date().toISOString(),
                  profile: raw.sender.user.profile
                    ? {
                        id: raw.sender.user.profile.id,
                        userId: raw.sender.user.profile.userId,
                        displayName: raw.sender.user.profile.displayName,
                        avatarUrl: raw.sender.user.profile.avatarUrl,
                        bio: raw.sender.user.profile.bio,
                        dateOfBirth: raw.sender.user.profile.dateOfBirth?.toISOString() || null,
                        updatedAt: raw.sender.user.profile.updatedAt ? raw.sender.user.profile.updatedAt.toISOString() : new Date().toISOString(),
                      }
                    : null,
                }
              : undefined,
          }
        : undefined,
      replyTo: null,
      reactions: [],
      reactionCounts: {},
      userReactions: [],
      isPinned: false,
    };
  }

  /**
   * Helper: Broadcast a rich calendar event message into the circle's primary chat channel.
   * "và chỉ cần thẻ sự kiện khi tạo hoặc nhắc thui":
   * - Tạo mới (CREATED) / Nhắc hẹn (REMINDER): Gửi tin nhắn chứa thông báo hệ thống + THẺ SỰ KIỆN.
   * - Sửa / Hủy: Cập nhật thẻ gốc trong DB (giữ action: 'CREATED') và gửi tin nhắn thông báo hệ thống (KHÔNG CÓ THẺ SỰ KIỆN).
   */
  private async broadcastCalendarEventMessage(
    circleId: string,
    member: any,
    event: any,
    action: 'CREATED' | 'UPDATED' | 'CANCELLED' | 'DELETED' | 'RSVP_UPDATED' = 'CREATED',
  ) {
    try {
      let channel: any = null;
      let existingMessage: any = null;

      // Khi sửa, hủy hoặc cập nhật RSVP: Tìm kênh chat nơi thẻ sự kiện gốc được đăng
      if (action !== 'CREATED' && this.prisma.message?.findFirst) {
        existingMessage = await this.prisma.message.findFirst({
          where: {
            channel: { circleId },
            content: {
              contains: `"eventId":"${event.id}"`,
            },
          },
          orderBy: { sentAt: 'asc' },
          include: {
            channel: true,
            sender: {
              include: {
                user: { select: PUBLIC_TOOL_USER_SELECT },
              },
            },
            reactions: true,
            pinnedRecord: true,
          },
        });
        channel = existingMessage?.channel;
      }

      if (!channel) {
        channel = await this.prisma.channel.findFirst({
          where: { circleId },
          orderBy: { createdAt: 'asc' },
        });
      }
      if (!channel) return;

      const creatorName =
        member.user?.profile?.displayName ||
        member.user?.email?.split('@')[0] ||
        member.nickname ||
        'Thành viên';

      const eventType = event.eventType || 'EVENT';
      let rsvpsData =
        eventType === 'EVENT' && event.rsvps && event.rsvps.length > 0
          ? this.computeRsvpBreakdown(event.rsvps)
          : undefined;

      if (eventType === 'EVENT' && !rsvpsData) {
        rsvpsData = {
          yesCount: 0,
          noCount: 0,
          maybeCount: 0,
          userRsvps: [],
        };
      }

      const payload: CalendarEventMessagePayload = {
        type: 'CALENDAR_EVENT',
        action,
        latestAction: action,
        eventId: event.id,
        eventType: eventType as any,
        isAllDay: Boolean((event as any).isAllDay),
        eventTitle: event.eventTitle || event.title,
        description: event.description || null,
        location: event.location || null,
        startTime: event.startTime instanceof Date ? event.startTime.toISOString() : String(event.startTime),
        endTime: event.endTime ? (event.endTime instanceof Date ? event.endTime.toISOString() : String(event.endTime)) : null,
        reminderTime: event.reminderTime ? (event.reminderTime instanceof Date ? event.reminderTime.toISOString() : String(event.reminderTime)) : null,
        isCancelled: Boolean(event.isCancelled || action === 'CANCELLED' || action === 'DELETED'),
        creatorName,
        lastActorName: creatorName,
        lastActorUserId: member.userId,
        rsvps: rsvpsData,
      };

      // 1) When an event is DELETED: remove all old chat cards/messages for this event
      // and notify live clients via broadcastMessageUpdated(latestAction: 'DELETED') so the card
      // disappears cleanly without inserting a hidden secondary message.
      if (action === 'DELETED') {
        if (this.prisma.message?.deleteMany) {
          await this.prisma.message.deleteMany({
            where: {
              channel: { circleId },
              content: {
                contains: `"eventId":"${event.id}"`,
              },
            },
          });
        }

        if (existingMessage) {
          this.chatGateway?.broadcastMessageUpdated(
            channel.id,
            this.mapMessageToEntity({
              ...existingMessage,
              content: `[CALENDAR_EVENT]:${JSON.stringify(payload)}`,
            }),
          );
        }
        return;
      }

      // 2) Khi SỬA hoặc HỦY sự kiện:
      // - Cập nhật thẻ gốc (nếu có): giữ action: 'CREATED' để thẻ gốc vẫn hiển thị giao diện thẻ đầy đủ kèm badge [Đã hủy], không bị co thành dòng text trùng lặp.
      // - Dọn dẹp các tin nhắn log text cũ (nếu có trước đó) để không bị ghi log nhiều lần trong tin nhắn.
      // - Tạo DUY NHẤT 1 dòng thông báo hệ thống mới nhất ở cuối chat.
      if (action !== 'CREATED') {
        if (existingMessage && existingMessage.content) {
          let parsedExisting: any = {};
          try {
            parsedExisting = JSON.parse(existingMessage.content.replace('[CALENDAR_EVENT]:', ''));
          } catch (err) {
            this.logger.warn(`Failed to parse existing calendar event message: ${err instanceof Error ? err.message : String(err)}`);
          }

          const updatedCardPayload: CalendarEventMessagePayload = {
            ...parsedExisting,
            eventType: event.eventType || parsedExisting.eventType || 'EVENT',
            isAllDay: Boolean((event as any).isAllDay),
            eventTitle: event.eventTitle || event.title,
            startTime: event.startTime instanceof Date ? event.startTime.toISOString() : String(event.startTime),
            endTime: event.endTime ? (event.endTime instanceof Date ? event.endTime.toISOString() : String(event.endTime)) : null,
            location: event.location || null,
            description: event.description || null,
            reminderTime: event.reminderTime ? (event.reminderTime instanceof Date ? event.reminderTime.toISOString() : String(event.reminderTime)) : null,
            isCancelled: Boolean(event.isCancelled || action === 'CANCELLED'),
            action: parsedExisting.action || 'CREATED', // Luôn giữ action: 'CREATED' cho thẻ gốc
            latestAction: action,
            lastActorName: creatorName,
            lastActorUserId: member.userId,
          };

          const updatedRaw = await this.prisma.message.update({
            where: { id: existingMessage.id },
            data: {
              content: `[CALENDAR_EVENT]:${JSON.stringify(updatedCardPayload)}`,
            },
            include: {
              sender: {
                include: {
                  user: { select: PUBLIC_TOOL_USER_SELECT },
                },
              },
              reactions: true,
              pinnedRecord: true,
            },
          });

          this.chatGateway?.broadcastMessageUpdated(channel.id, this.mapMessageToEntity(updatedRaw));
        }

        // Remove any legacy secondary log messages for this event; activity is shown in the original card footer.
        if (this.prisma.message?.deleteMany) {
          await this.prisma.message.deleteMany({
            where: {
              channel: { circleId },
              content: {
                contains: `"eventId":"${event.id}"`,
              },
              NOT: existingMessage ? { id: existingMessage.id } : undefined,
            },
          });
        }
        return;
      }

      const rawMessage = await this.prisma.message.create({
        data: {
          channelId: channel.id,
          memberId: member.id,
          type: 'TEXT',
          content: `[CALENDAR_EVENT]:${JSON.stringify(payload)}`,
        },
        include: {
          sender: {
            include: {
              user: { select: PUBLIC_TOOL_USER_SELECT },
            },
          },
          reactions: true,
          pinnedRecord: true,
        },
      });

      this.chatGateway?.broadcastNewMessage(channel.id, this.mapMessageToEntity(rawMessage));
    } catch (err) {
      console.error('Failed to broadcast calendar event message to channel:', err);
    }
  }

}
