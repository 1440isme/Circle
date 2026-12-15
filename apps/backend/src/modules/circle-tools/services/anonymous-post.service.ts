import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Inject,
  Optional,
  forwardRef,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service';
import { CreateAnonymousPostDto } from '../dto/circle-tools.dto';
import { ChatGateway } from '../../chat/chat.gateway';
import { CircleToolsSupportService } from './circle-tools-support.service';

@Injectable()
export class AnonymousPostService {

  constructor(
    private readonly prisma: PrismaService,
    private readonly support: CircleToolsSupportService,
    @Optional()
    @Inject(forwardRef(() => ChatGateway))
    private readonly chatGateway?: ChatGateway,
  ) {}

  async getAnonymousPosts(
    circleId: string,
    userId: string,
    postId?: string,
    page?: { take: number; before?: { postedAt: Date; id: string } },
  ) {
    await this.support.getMemberOrThrow(circleId, userId);

    const before = page?.before;
    const posts = await this.prisma.anonymousPost.findMany({
      where: {
        circleId,
        ...(postId && { id: postId }),
        ...(before && {
          OR: [
            { postedAt: { lt: before.postedAt } },
            { postedAt: before.postedAt, id: { lt: before.id } },
          ],
        }),
      },
      orderBy: [{ postedAt: 'desc' }, { id: 'desc' }],
      take: page?.take,
      select: {
        id: true,
        circleId: true,
        content: true,
        cardTheme: true,
        postedAt: true,
        reactions: {
          select: {
            emoji: true,
            userId: true,
            id: true,
            user: { select: { profile: { select: { displayName: true, avatarUrl: true } } } },
          },
        },
      },
    });

    return posts.map((post) => {
      // Guard: Ensure user has at most 1 reaction marked as userReacted: true
      let userReactedEmoji: string | null = null;
      for (const r of post.reactions || []) {
        if (r.userId === userId) {
          userReactedEmoji = r.emoji;
          break;
        }
      }

      const map = new Map<string, { count: number; userReacted: boolean }>();
      for (const r of post.reactions || []) {
        const cur = map.get(r.emoji) || { count: 0, userReacted: false };
        cur.count++;
        if (r.userId === userId && r.emoji === userReactedEmoji) {
          cur.userReacted = true;
        }
        map.set(r.emoji, cur);
      }
      return {
        id: post.id,
        circleId: post.circleId,
        content: post.content,
        cardTheme: post.cardTheme,
        postedAt: post.postedAt,
        reactors: post.reactions.map(({ id, emoji, user }) => ({
          id,
          emoji,
          name: user.profile?.displayName,
          avatarUrl: user.profile?.avatarUrl ?? null,
        })),
        reactions: Array.from(map.entries()).map(([emoji, item]) => ({
          emoji,
          count: item.count,
          userReacted: item.userReacted,
        })),
      };
    });
  }

  async getAnonymousPostsPage(circleId: string, userId: string, cursor?: string) {
    const pageSize = 24;
    let before: { postedAt: Date; id: string } | undefined;
    if (cursor !== undefined) {
      const [date, id, extra] = cursor.split('|');
      const postedAt = new Date(date ?? '');
      if (!id || id.length > 100 || extra !== undefined || Number.isNaN(postedAt.getTime())) {
        throw new BadRequestException('Invalid anonymous post cursor');
      }
      before = { postedAt, id };
    }

    const posts = await this.getAnonymousPosts(circleId, userId, undefined, { take: pageSize + 1, before });
    const items = posts.slice(0, pageSize);
    const last = items[items.length - 1];
    return {
      items,
      nextCursor: posts.length > pageSize && last ? `${last.postedAt.toISOString()}|${last.id}` : null,
    };
  }

  async toggleAnonymousPostReaction(circleId: string, postId: string, userId: string, emoji: string) {
    await this.support.getMemberOrThrow(circleId, userId);

    const post = await this.prisma.anonymousPost.findFirst({
      where: { id: postId, circleId },
    });

    if (!post) {
      throw new NotFoundException('Không tìm thấy bài viết');
    }

    if (!emoji || emoji.trim().length === 0) {
      throw new BadRequestException('Biểu cảm không hợp lệ');
    }

    const cleanEmoji = emoji.trim();

    const { action, allReactions } = await this.prisma.$transaction(async (tx) => {
      const existingSameEmoji = await tx.anonymousPostReaction.findUnique({
        where: {
          postId_userId_emoji: {
            postId,
            userId,
            emoji: cleanEmoji,
          },
        },
      });

      const action = existingSameEmoji ? 'REMOVED' : 'ADDED';

      if (existingSameEmoji) {
        await tx.anonymousPostReaction.delete({
          where: { id: existingSameEmoji.id },
        });
      } else {
        await tx.anonymousPostReaction.deleteMany({
          where: {
            postId,
            userId,
          },
        });

        await tx.anonymousPostReaction.create({
          data: {
            postId,
            userId,
            emoji: cleanEmoji,
          },
        });
      }

      const allReactions = await tx.anonymousPostReaction.findMany({
        where: { postId },
        select: {
          id: true,
          emoji: true,
          user: { select: { profile: { select: { displayName: true, avatarUrl: true } } } },
        },
      });
      return { action, allReactions };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    const reactionMap = new Map<string, number>();
    for (const r of allReactions) {
      reactionMap.set(r.emoji, (reactionMap.get(r.emoji) || 0) + 1);
    }

    const reactionSummary = Array.from(reactionMap.entries()).map(([em, count]) => ({
      emoji: em,
      count,
    }));

    if (this.chatGateway) {
      this.chatGateway.broadcastAnonymousPostReaction(circleId, {
        postId,
        circleId,
        reactions: reactionSummary,
        toggledEmoji: cleanEmoji,
        action,
        userId,
      });
    }

    return {
      postId,
      reactions: reactionSummary,
      userReacted: action === 'ADDED',
      myReactions: reactionSummary.map((reaction) => ({
        ...reaction,
        userReacted: action === 'ADDED' && reaction.emoji === cleanEmoji,
      })),
      reactors: allReactions.map(({ id, emoji, user }) => ({
        id,
        emoji,
        name: user?.profile?.displayName,
        avatarUrl: user?.profile?.avatarUrl ?? null,
      })),
      toggledEmoji: cleanEmoji,
    };
  }

  async createAnonymousPost(circleId: string, userId: string, dto: CreateAnonymousPostDto) {
    // Verify user belongs to this circle, but DO NOT store any user/member ID
    await this.support.getMemberOrThrow(circleId, userId);

    if (!dto.content || dto.content.trim().length === 0) {
      throw new BadRequestException('Nội dung tâm sự không được để trống');
    }

    return this.prisma.anonymousPost.create({
      data: {
        circleId,
        content: dto.content.trim(),
        cardTheme: dto.cardTheme || 'sunset',
      },
      select: {
        id: true,
        circleId: true,
        content: true,
        cardTheme: true,
        postedAt: true,
      },
    });
  }

  async deleteAnonymousPost(circleId: string, postId: string, userId: string) {
    await this.support.getMemberOrThrow(circleId, userId);

    const { count } = await this.prisma.anonymousPost.deleteMany({
      where: { id: postId, circleId },
    });

    if (count === 0) {
      throw new NotFoundException('Không tìm thấy bài viết');
    }

    return { success: true };
  }

}
