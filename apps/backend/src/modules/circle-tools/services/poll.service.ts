import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  ConflictException,
  Inject,
  Optional,
  forwardRef,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service';
import {
  CreatePollDto,
  UpdatePollDto,
  VotePollDto,
  AddPollOptionDto,
} from '../dto/circle-tools.dto';
import { NotificationType } from '@circle/types';
import { getDefaultPollDeadlineIso } from '@circle/shared';
import { ChatGateway } from '../../chat/chat.gateway';
import { NotificationEventsService } from '../../notifications/notification-events.service';
import { CircleToolsSupportService, PUBLIC_TOOL_USER_SELECT } from './circle-tools-support.service';

@Injectable()
export class PollService {

  constructor(
    private readonly prisma: PrismaService,
    private readonly support: CircleToolsSupportService,
    @Optional()
    @Inject(forwardRef(() => ChatGateway))
    private readonly chatGateway?: ChatGateway,
    @Optional() private readonly notificationEvents?: NotificationEventsService,
  ) {}

  async getPolls(circleId: string, userId: string) {
    const member = await this.support.getMemberOrThrow(circleId, userId);

    const polls = await this.prisma.groupPoll.findMany({
      where: { circleId },
      include: {
        creator: {
          include: {
            user: { select: PUBLIC_TOOL_USER_SELECT },
          },
        },
        options: {
          orderBy: { orderIndex: 'asc' },
          include: {
            votes: {
              include: {
                member: {
                  include: {
                    user: { select: PUBLIC_TOOL_USER_SELECT },
                  },
                },
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });

    return polls.map((poll) => {
      const allVotes = Array.isArray((poll as any).votes)
        ? (poll as any).votes
        : poll.options.flatMap((o) => o.votes || []);
      const totalVotes = allVotes.length;
      const userVotes = allVotes.filter((v: any) => v.memberId === member.id);
      const userVotedOptionIds = userVotes.map((v: any) => v.optionId);
      const userVotedOptionId = userVotedOptionIds[0] || null;

      const { votes: _votes, ...details } = poll as any;
      return {
        ...details,
        canManage: this.canManagePoll(member, poll),
        totalVotes,
        userVotedOptionId,
        userVotedOptionIds,
        options: poll.options.map((opt) => {
          const voteCount = opt.votes.length;
          const percentage = totalVotes > 0 ? Math.round((voteCount / totalVotes) * 100) : 0;
          const sanitizedVotes = poll.isAnonymous
            ? opt.votes.map((v) => ({ id: v.id, votedAt: v.votedAt, isAnonymous: true }))
            : opt.votes;
          return {
            id: opt.id,
            pollId: opt.pollId,
            optionText: opt.optionText,
            orderIndex: opt.orderIndex,
            voteCount,
            percentage,
            votes: sanitizedVotes,
          };
        }),
      };
    });
  }

  async getPollById(circleId: string, pollId: string, userId: string) {
    const member = await this.support.getMemberOrThrow(circleId, userId);

    const poll = await this.prisma.groupPoll.findFirst({
      where: { id: pollId, circleId },
      include: {
        creator: {
          include: {
            user: { select: PUBLIC_TOOL_USER_SELECT },
          },
        },
        options: {
          orderBy: { orderIndex: 'asc' },
          include: {
            votes: {
              include: {
                member: {
                  include: {
                    user: { select: PUBLIC_TOOL_USER_SELECT },
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!poll) {
      throw new NotFoundException('Không tìm thấy cuộc bình chọn');
    }

    const allVotes = Array.isArray((poll as any).votes)
      ? (poll as any).votes
      : poll.options.flatMap((o) => o.votes || []);
    const totalVotes = allVotes.length;
    const userVotes = allVotes.filter((v: any) => v.memberId === member.id);
    const userVotedOptionIds = userVotes.map((v: any) => v.optionId);
    const userVotedOptionId = userVotedOptionIds[0] || null;

    // Append-only activity log (issue #148): stored per-action entries,
    // merged with the deadline-change history recorded on the poll itself
    // (playbook COL-15 requires deadline changes to be shown on the poll).
    const storedActivity = await this.support.getCollabActivity(circleId, 'POLL', pollId);
    const deadlineActivity = (Array.isArray(poll.deadlineChanges) ? poll.deadlineChanges : []).map(
      (change: any, idx: number) => ({
        id: `deadline-${idx}-${change.changedAt}`,
        entityType: 'POLL',
        entityId: pollId,
        actorUserId: null,
        actorName: null,
        action: 'POLL_DEADLINE_CHANGED',
        detail: { deadline: change.deadline ?? null },
        createdAt: change.changedAt,
      }),
    );
    let activity = [...storedActivity, ...deadlineActivity].sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime() ||
        String(b.id).localeCompare(String(a.id)),
    );
    if (poll.isAnonymous) {
      // Anonymous polls must never expose who voted for what (COL-14):
      // vote entries are dropped and actor identity is stripped.
      activity = activity
        .filter((entry) => entry.action !== 'POLL_VOTED')
        .map((entry) => ({ ...entry, actorUserId: null, actorName: null }));
    }

    const { votes: _votes, ...details } = poll as any;
    return {
      ...details,
      canManage: this.canManagePoll(member, poll),
      totalVotes,
      userVotedOptionId,
      userVotedOptionIds,
      activity,
      options: poll.options.map((opt) => {
        const voteCount = opt.votes.length;
        const percentage = totalVotes > 0 ? Math.round((voteCount / totalVotes) * 100) : 0;
        const sanitizedVotes = poll.isAnonymous
          ? opt.votes.map((v) => ({ id: v.id, votedAt: v.votedAt, isAnonymous: true }))
          : opt.votes;
        return {
          id: opt.id,
          pollId: opt.pollId,
          optionText: opt.optionText,
          orderIndex: opt.orderIndex,
          voteCount,
          percentage,
          votes: sanitizedVotes,
        };
      }),
    };
  }

  async createPoll(circleId: string, userId: string, dto: CreatePollDto) {
    const member = await this.support.getMemberOrThrow(circleId, userId);

    const validOptions = this.validatePollOptions(dto.options);
    const question = this.validatePollQuestion(dto.question);
    const deadline = this.parsePollDeadline(
      dto.deadline === undefined ? getDefaultPollDeadlineIso() : dto.deadline,
    );

    const poll = await this.prisma.$transaction(async (tx) => {
      const createdPoll = await tx.groupPoll.create({
        data: {
          circleId,
          createdById: member.id,
          question,
          deadline,
          isMultipleChoice: dto.isMultipleChoice ?? false,
          isAnonymous: dto.isAnonymous ?? false,
          isClosed: false,
        },
      });

      for (let i = 0; i < validOptions.length; i++) {
        const optionText = validOptions[i] || `Phương án ${i + 1}`;
        await tx.pollOption.create({
          data: {
            pollId: createdPoll.id,
            optionText,
            orderIndex: i,
          },
        });
      }

      return createdPoll;
    });

    const fullPoll = await this.getPollById(circleId, poll.id, userId);
    this.chatGateway?.broadcastPollCreated(circleId, this.publicPollEvent(fullPoll));
    await this.notificationEvents?.notifyCircle({
      circleId, actorId: userId, targetId: fullPoll.id, type: NotificationType.POLL_NEW,
    });
    return fullPoll;
  }

  async updatePoll(circleId: string, pollId: string, userId: string, dto: UpdatePollDto) {
    const member = await this.support.getMemberOrThrow(circleId, userId);
    if (!dto || (
      dto.question === undefined &&
      dto.options === undefined &&
      dto.isMultipleChoice === undefined &&
      dto.deadline === undefined
    )) {
      throw new BadRequestException('Không có thay đổi để lưu');
    }
    if (dto.isMultipleChoice !== undefined && typeof dto.isMultipleChoice !== 'boolean') {
      throw new BadRequestException('Chế độ chọn nhiều không hợp lệ');
    }
    const question = dto.question === undefined ? undefined : this.validatePollQuestion(dto.question);
    const options = dto.options === undefined ? undefined : this.validatePollOptions(dto.options);

    await this.runPollTransaction(async (tx) => {
      const poll = await tx.groupPoll.findFirst({
        where: { id: pollId, circleId },
        include: {
          _count: { select: { votes: true } },
          options: { orderBy: { orderIndex: 'asc' } },
        },
      });
      if (!poll) throw new NotFoundException('Không tìm thấy cuộc bình chọn');
      if (!this.canManagePoll(member, poll)) {
        throw new ForbiddenException('Bạn không có quyền sửa cuộc bình chọn');
      }
      const now = new Date();
      if (poll.isClosed || (poll.deadline && poll.deadline <= now)) {
        throw new ConflictException('Cuộc bình chọn đã đóng hoặc hết hạn');
      }

      const hasVotes = poll._count.votes > 0;
      let appendedOptions: string[] | null = null;

      if (hasVotes) {
        if (
          (question !== undefined && question !== poll.question) ||
          (dto.isMultipleChoice !== undefined && dto.isMultipleChoice !== poll.isMultipleChoice)
        ) {
          throw new ConflictException('Đã có lượt bình chọn. Chỉ có thể đổi hạn hoặc thêm phương án mới.');
        }
        if (options !== undefined) {
          const keepsExistingPrefix =
            options.length >= poll.options.length &&
            poll.options.every((existingOpt, idx) => options[idx] === existingOpt.optionText.trim());
          if (!keepsExistingPrefix) {
            throw new ConflictException('Không thể sửa hoặc xoá các phương án đã có bình chọn.');
          }
          appendedOptions = options.slice(poll.options.length);
        }
      }

      const deadline = dto.deadline === undefined ? undefined : this.parsePollDeadline(dto.deadline, now);
      const deadlineChanged = deadline !== undefined &&
        (deadline?.getTime() ?? null) !== (poll.deadline?.getTime() ?? null);
      const previousChanges = Array.isArray(poll.deadlineChanges) ? poll.deadlineChanges : [];
      await tx.groupPoll.update({
        where: { id: pollId },
        data: {
          ...(!hasVotes && question !== undefined ? { question } : {}),
          ...(!hasVotes && dto.isMultipleChoice !== undefined ? { isMultipleChoice: dto.isMultipleChoice } : {}),
          ...(deadlineChanged && {
            deadline,
            deadlineChanges: [
              ...previousChanges,
              { changedAt: now.toISOString(), deadline: deadline?.toISOString() ?? null },
            ] as Prisma.InputJsonArray,
          }),
          ...(!hasVotes && options && {
            options: {
              deleteMany: {},
              create: options.map((optionText, orderIndex) => ({ optionText, orderIndex })),
            },
          }),
        },
      });

      if (hasVotes && appendedOptions && appendedOptions.length > 0) {
        const startOrder = poll.options.reduce((max, opt) => Math.max(max, opt.orderIndex), -1) + 1;
        await tx.pollOption.createMany({
          data: appendedOptions.map((optionText, idx) => ({
            pollId,
            optionText,
            orderIndex: startOrder + idx,
          })),
        });
      }
    });

    const updatedPoll = await this.getPollById(circleId, pollId, userId);
    this.chatGateway?.broadcastPollUpdated(circleId, pollId);
    return updatedPoll;
  }

  /**
   * Allows any active Circle member to append a new option to an open poll.
   */
  async addPollOption(circleId: string, pollId: string, userId: string, dto: AddPollOptionDto) {
    const member = await this.support.getMemberOrThrow(circleId, userId);
    const optionText = typeof dto?.optionText === 'string' ? dto.optionText.trim() : '';
    if (!optionText || optionText.length > 200) {
      throw new BadRequestException('Phương án bình chọn không hợp lệ');
    }

    await this.runPollTransaction(async (tx) => {
      const poll = await tx.groupPoll.findFirst({
        where: { id: pollId, circleId },
        include: {
          options: { orderBy: { orderIndex: 'asc' } },
        },
      });
      if (!poll) throw new NotFoundException('Không tìm thấy cuộc bình chọn');
      const now = new Date();
      if (poll.isClosed || (poll.deadline && poll.deadline <= now)) {
        throw new ConflictException('Cuộc bình chọn đã đóng hoặc hết hạn');
      }
      if (poll.options.length >= 10) {
        throw new BadRequestException('Cuộc bình chọn cần từ 2 đến 10 phương án khác nhau');
      }
      if (poll.options.some((opt) => opt.optionText.trim().toLowerCase() === optionText.toLowerCase())) {
        throw new BadRequestException('Lựa chọn này đã tồn tại');
      }
      const nextOrder = poll.options.reduce((max, opt) => Math.max(max, opt.orderIndex), -1) + 1;
      await tx.pollOption.create({
        data: {
          pollId,
          optionText,
          orderIndex: nextOrder,
        },
      });
      await this.support.recordCollabActivity(tx, {
        circleId,
        entityType: 'POLL',
        entityId: pollId,
        actorUserId: userId,
        actorName: this.support.collabActorName(member),
        action: 'POLL_OPTION_ADDED',
        detail: { optionText },
      });
    });

    const updatedPoll = await this.getPollById(circleId, pollId, userId);
    this.chatGateway?.broadcastPollUpdated(circleId, pollId);
    return updatedPoll;
  }

  private publicPollEvent(poll: Awaited<ReturnType<PollService['getPollById']>>) {
    const { canManage, userVotedOptionId, userVotedOptionIds, ...publicPoll } = poll;
    return publicPoll;
  }

  private canManagePoll(member: { id: string; role: string }, poll: { createdById: string | null }) {
    return poll.createdById === member.id || member.role === 'OWNER' || member.role === 'ADMIN';
  }

  private validatePollQuestion(question: unknown): string {
    if (typeof question !== 'string' || !question.trim()) {
      throw new BadRequestException('Vui lòng nhập câu hỏi bình chọn');
    }
    return question.trim();
  }

  private validatePollOptions(options: unknown): string[] {
    if (!Array.isArray(options) || options.some((option) => typeof option !== 'string')) {
      throw new BadRequestException('Phương án bình chọn không hợp lệ');
    }
    const normalized = options.map((option: string) => option.trim()).filter(Boolean);
    if (normalized.length < 2 || normalized.length > 10 ||
        new Set(normalized.map((option) => option.toLowerCase())).size !== normalized.length) {
      throw new BadRequestException('Cuộc bình chọn cần từ 2 đến 10 phương án khác nhau');
    }
    return normalized;
  }

  private parsePollDeadline(value: string | null, now = new Date()): Date | null {
    if (value === null) return null;
    const deadline = typeof value === 'string' ? new Date(value) : new Date(Number.NaN);
    if (!Number.isFinite(deadline.getTime()) || deadline <= now) {
      throw new BadRequestException('Hạn bình chọn phải là thời điểm hợp lệ trong tương lai');
    }
    return deadline;
  }

  private async runPollTransaction<T>(work: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    try {
      return await this.prisma.$transaction(work, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
        throw new ConflictException('Cuộc bình chọn vừa thay đổi. Vui lòng thử lại.');
      }
      throw error;
    }
  }

  async votePoll(circleId: string, pollId: string, userId: string, dto: VotePollDto) {
    const member = await this.support.getMemberOrThrow(circleId, userId);

    const recorded = await this.runPollTransaction(async (tx) => {
      const poll = await tx.groupPoll.findFirst({
        where: { id: pollId, circleId },
        include: { options: true },
      });
      if (!poll) throw new NotFoundException('Không tìm thấy cuộc bình chọn');
      if (poll.isClosed || (poll.deadline && poll.deadline <= new Date())) {
        throw new BadRequestException('Cuộc bình chọn này đã kết thúc hoặc quá hạn');
      }

      const optionIds = [...new Set(dto.optionIds?.length ? dto.optionIds : dto.optionId ? [dto.optionId] : [])];
      if (optionIds.length === 0) {
        throw new BadRequestException('Vui lòng chọn ít nhất một phương án');
      }
      const validOptionIds = new Set(poll.options.map((option) => option.id));
      if (optionIds.some((id) => !validOptionIds.has(id))) {
        throw new BadRequestException('Phương án bình chọn không hợp lệ');
      }
      if (!poll.isMultipleChoice && optionIds.length > 1) {
        throw new BadRequestException('Cuộc bình chọn chỉ cho phép chọn một phương án');
      }

      const existing = await tx.pollVote.findMany({
        where: { pollId, memberId: member.id },
        select: { optionId: true },
      });
      if (existing.length) {
        if (existing.length === optionIds.length && existing.every((vote) => optionIds.includes(vote.optionId))) {
          return false;
        }
        await tx.pollVote.deleteMany({
          where: { pollId, memberId: member.id },
        });
      }

      await tx.pollVote.createMany({
        data: optionIds.map((optionId) => ({ pollId, optionId, memberId: member.id })),
      });

      // Append-only activity log: bulk-insert one entry per voted option
      // in the same Serializable transaction (issue #148).
      // For anonymous polls (COL-14), never persist voter identity.
      const actorName = poll.isAnonymous ? null : this.support.collabActorName(member);
      const actorUserId = poll.isAnonymous ? null : userId;
      await tx.collabActivityLog.createMany({
        data: optionIds.map((optionId) => ({
          circleId,
          entityType: 'POLL',
          entityId: pollId,
          actorUserId,
          actorName,
          action: 'POLL_VOTED',
          detail: {
            optionId,
            optionText: poll.options.find((option) => option.id === optionId)?.optionText ?? '',
          } as Prisma.InputJsonValue,
        })),
      });

      return true;
    });

    const updatedPoll = await this.getPollById(circleId, pollId, userId);
    if (recorded) this.chatGateway?.broadcastPollVoted(circleId, { id: updatedPoll.id });
    return updatedPoll;
  }

  async closePoll(circleId: string, pollId: string, userId: string) {
    const member = await this.support.getMemberOrThrow(circleId, userId);

    const poll = await this.prisma.groupPoll.findFirst({
      where: { id: pollId, circleId },
    });

    if (!poll) {
      throw new NotFoundException('Không tìm thấy cuộc bình chọn');
    }

    if (!this.canManagePoll(member, poll)) {
      throw new ForbiddenException('Chỉ người tạo hoặc quản trị viên vòng tròn mới có quyền đóng cuộc bình chọn');
    }

    await this.prisma.groupPoll.update({
      where: { id: pollId },
      data: { isClosed: true },
    });

    const updatedPoll = await this.getPollById(circleId, pollId, userId);
    this.chatGateway?.broadcastPollClosed(circleId, this.publicPollEvent(updatedPoll));
    await this.notificationEvents?.notifyCircle({
      circleId, actorId: userId, targetId: updatedPoll.id, type: NotificationType.POLL_CLOSED,
    });
    return updatedPoll;
  }

  async deletePoll(circleId: string, pollId: string, userId: string) {
    const member = await this.support.getMemberOrThrow(circleId, userId);

    const poll = await this.prisma.groupPoll.findFirst({
      where: { id: pollId, circleId },
    });

    if (!poll) {
      throw new NotFoundException('Không tìm thấy cuộc bình chọn');
    }

    if (!this.canManagePoll(member, poll)) {
      throw new ForbiddenException('Chỉ người tạo hoặc quản trị viên vòng tròn mới có quyền xóa cuộc bình chọn');
    }

    await this.prisma.groupPoll.delete({
      where: { id: pollId },
    });

    this.chatGateway?.broadcastPollDeleted(circleId, { circleId, pollId });
    return { success: true };
  }

}
