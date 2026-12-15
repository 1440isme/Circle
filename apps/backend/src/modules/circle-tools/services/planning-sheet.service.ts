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
import { MemberStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service';
import {
  CreatePlanningSheetDto,
  UpdatePlanningSheetDto,
  AddSheetColumnDto,
  UpdateSheetColumnDto,
  ReorderSheetColumnsDto,
  AddSheetRowDto,
  UpdateSheetCellDto,
} from '../dto/circle-tools.dto';
import { PlanningSheetMessagePayload } from '@circle/types';
import { computePlanningSheetSummary, getPlanningTemplate } from '@circle/shared';
import { ChatGateway } from '../../chat/chat.gateway';
import { CircleToolsSupportService, PUBLIC_TOOL_USER_SELECT } from './circle-tools-support.service';

@Injectable()
export class PlanningSheetService {

  constructor(
    private readonly prisma: PrismaService,
    private readonly support: CircleToolsSupportService,
    @Optional()
    @Inject(forwardRef(() => ChatGateway))
    private readonly chatGateway?: ChatGateway,
  ) {}

  async getPlanningSheets(circleId: string, userId: string) {
    await this.support.getMemberOrThrow(circleId, userId);

    return this.prisma.planningSheet.findMany({
      where: { circleId },
      include: {
        columns: {
          orderBy: { columnIndex: 'asc' },
        },
        rows: {
          orderBy: { rowIndex: 'asc' },
          take: 200,
          include: {
            cells: {
              select: {
                id: true,
                rowId: true,
                columnId: true,
                cellValue: true,
                lastEditedById: true,
                updatedAt: true,
              },
            },
          },
        },
        creator: {
          include: {
            user: { select: PUBLIC_TOOL_USER_SELECT },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getPlanningSheetById(
    circleId: string,
    sheetId: string,
    userId: string,
    pagination?: { limit?: number; offset?: number },
  ) {
    await this.support.getMemberOrThrow(circleId, userId);

    const rowTake = pagination?.limit
      ? Math.min(Math.max(Math.trunc(pagination.limit), 1), 200)
      : 500;
    const rowSkip = pagination?.offset ? Math.max(Math.trunc(pagination.offset), 0) : undefined;

    const sheet = await this.prisma.planningSheet.findFirst({
      where: { id: sheetId, circleId },
      include: {
        columns: {
          orderBy: { columnIndex: 'asc' },
        },
        rows: {
          orderBy: { rowIndex: 'asc' },
          take: rowTake,
          ...(rowSkip ? { skip: rowSkip } : {}),
          include: {
            cells: {
              select: {
                id: true,
                rowId: true,
                columnId: true,
                cellValue: true,
                lastEditedById: true,
                updatedAt: true,
              },
            },
          },
        },
        creator: {
          include: {
            user: { select: PUBLIC_TOOL_USER_SELECT },
          },
        },
      },
    });

    if (!sheet) {
      throw new NotFoundException('Không tìm thấy bảng kế hoạch');
    }

    const activity = await this.support.getCollabActivity(circleId, 'PLANNING_SHEET', sheetId);
    return { ...sheet, activity };
  }

  async createPlanningSheet(circleId: string, userId: string, dto: CreatePlanningSheetDto) {
    const member = await this.support.getMemberOrThrow(circleId, userId);

    type ColDef = { title: string; type: string; config?: Record<string, unknown> };
    let parsedColumns: ColDef[] = [];
    const templateType = dto.templateType || 'custom';
    let defaultInitialRows: Array<Record<number, string> | string[]> = [];
    const templateLocale = dto.locale === 'en' ? 'en' : 'vi';
    const tpl = getPlanningTemplate(templateType, templateLocale);

    if (dto.columns && dto.columns.length > 0) {
      parsedColumns = dto.columns.map((col, idx) => {
        if (typeof col === 'string') {
          return { title: col, type: 'text' };
        }
        return {
          title: col.columnTitle || `Cột ${idx + 1}`,
          type: col.columnType || 'text',
          config: col.columnConfig,
        };
      });
    } else if (tpl) {
      parsedColumns = tpl.columns.map((col: any) => ({
        title: col.columnTitle,
        type: col.columnType,
        config: col.columnConfig,
      }));
      defaultInitialRows = tpl.initialRows;
    } else {
      parsedColumns = [
        { title: 'Cột 1', type: 'text' },
        { title: 'Cột 2', type: 'text' },
        { title: 'Cột 3', type: 'text' },
      ];
      defaultInitialRows = [
        ['', '', ''],
        ['', '', ''],
        ['', '', ''],
      ];
    }

    const initialRowsData = (dto.initialRows && dto.initialRows.length > 0)
      ? dto.initialRows
      : defaultInitialRows;
    const rowCount = Math.max(initialRowsData.length, dto.initialRowCount && dto.initialRowCount > 0 ? dto.initialRowCount : 3);

    const sheet = await this.prisma.$transaction(async (tx) => {
      const createdSheet = await tx.planningSheet.create({
        data: {
          circleId,
          createdById: member.id,
          title: dto.title.trim(),
          templateType: dto.templateType || 'custom',
          metadata: (dto.metadata as any) || undefined,
        },
      });

      const createdColumns = [];
      for (let i = 0; i < parsedColumns.length; i++) {
        const colDef = parsedColumns[i]!;
        const col = await tx.sheetColumn.create({
          data: {
            sheetId: createdSheet.id,
            columnIndex: i,
            columnTitle: colDef.title,
            columnType: colDef.type,
            columnConfig: (colDef.config as any) || undefined,
          },
        });
        createdColumns.push(col);
      }

      for (let r = 0; r < rowCount; r++) {
        const row = await tx.sheetRow.create({
          data: {
            sheetId: createdSheet.id,
            rowIndex: r,
          },
        });

        const rowValues = initialRowsData[r] || {};

        for (let c = 0; c < createdColumns.length; c++) {
          const col = createdColumns[c]!;
          let cellVal = '';
          if (Array.isArray(rowValues)) {
            cellVal = rowValues[c] !== undefined ? String(rowValues[c]) : '';
          } else if (rowValues && typeof rowValues === 'object') {
            const anyRow = rowValues as Record<string, unknown>;
            const val = anyRow[col.id] !== undefined ? anyRow[col.id] : anyRow[c];
            cellVal = val !== undefined ? String(val) : '';
          }
          await tx.sheetCell.create({
            data: {
              rowId: row.id,
              columnId: col.id,
              cellValue: cellVal,
            },
          });
        }
      }

      return createdSheet;
    });

    const fullSheet = await this.getPlanningSheetById(circleId, sheet.id, userId);
    this.chatGateway?.broadcastSheetStructureUpdated(circleId, fullSheet);
    return fullSheet;
  }

  async updatePlanningSheet(circleId: string, sheetId: string, userId: string, dto: UpdatePlanningSheetDto) {
    const member = await this.support.getMemberOrThrow(circleId, userId);

    const sheet = await this.prisma.planningSheet.findFirst({
      where: { id: sheetId, circleId },
    });
    if (!sheet) {
      throw new NotFoundException('Không tìm thấy bảng kế hoạch');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.planningSheet.update({
        where: { id: sheetId },
        data: {
          title: dto.title !== undefined ? dto.title.trim() : undefined,
          metadata: dto.metadata !== undefined ? (dto.metadata as any) : undefined,
        },
      });

      if (dto.title !== undefined && dto.title.trim() !== sheet.title) {
        await this.support.recordCollabActivity(tx, {
          circleId,
          entityType: 'PLANNING_SHEET',
          entityId: sheetId,
          actorUserId: userId,
          actorName: this.support.collabActorName(member),
          action: 'SHEET_RENAMED',
          detail: { title: dto.title.trim() },
        });
      }
    });

    const fullSheet = await this.getPlanningSheetById(circleId, sheetId, userId);
    this.chatGateway?.broadcastSheetStructureUpdated(circleId, fullSheet);
    return fullSheet;
  }

  async addSheetColumn(circleId: string, sheetId: string, userId: string, dto: AddSheetColumnDto) {
    await this.support.getMemberOrThrow(circleId, userId);

    const sheet = await this.prisma.planningSheet.findFirst({
      where: { id: sheetId, circleId },
      include: {
        columns: true,
        rows: true,
      },
    });

    if (!sheet) {
      throw new NotFoundException('Không tìm thấy bảng kế hoạch');
    }

    const nextColIndex = sheet.columns.length;
    await this.prisma.$transaction(async (tx) => {
      const newCol = await tx.sheetColumn.create({
        data: {
          sheetId,
          columnIndex: nextColIndex,
          columnTitle: dto.columnTitle.trim(),
          columnType: dto.columnType || 'text',
          columnConfig: (dto.columnConfig as any) || undefined,
        },
      });

      for (const row of sheet.rows) {
        await tx.sheetCell.create({
          data: {
            rowId: row.id,
            columnId: newCol.id,
            cellValue: '',
          },
        });
      }
    });

    const updatedSheet = await this.getPlanningSheetById(circleId, sheetId, userId);
    this.chatGateway?.broadcastSheetStructureUpdated(circleId, updatedSheet);
    return updatedSheet;
  }

  private async assertSheetInCircle(circleId: string, sheetId: string): Promise<void> {
    const sheet = await this.prisma.planningSheet.findFirst({
      where: { id: sheetId, circleId },
      select: { id: true },
    });
    if (!sheet) {
      throw new NotFoundException('Không tìm thấy bảng kế hoạch');
    }
  }

  async updateSheetColumn(
    circleId: string,
    sheetId: string,
    columnId: string,
    userId: string,
    dto: UpdateSheetColumnDto,
  ) {
    await this.support.getMemberOrThrow(circleId, userId);
    await this.assertSheetInCircle(circleId, sheetId);

    const column = await this.prisma.sheetColumn.findFirst({
      where: { id: columnId, sheetId },
    });

    if (!column) {
      throw new NotFoundException('Không tìm thấy cột bảng tính');
    }

    await this.prisma.sheetColumn.update({
      where: { id: columnId },
      data: {
        columnTitle: dto.columnTitle !== undefined ? dto.columnTitle.trim() : undefined,
        columnType: dto.columnType !== undefined ? dto.columnType : undefined,
        columnConfig: dto.columnConfig !== undefined ? (dto.columnConfig as any) : undefined,
      },
    });

    const updatedSheet = await this.getPlanningSheetById(circleId, sheetId, userId);
    this.chatGateway?.broadcastSheetStructureUpdated(circleId, updatedSheet);
    return updatedSheet;
  }

  private async runSheetTransaction<T>(work: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    try {
      return await this.prisma.$transaction(work, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
        throw new ConflictException('Bảng kế hoạch vừa thay đổi. Vui lòng thử lại.');
      }
      throw error;
    }
  }

  async reorderSheetColumns(
    circleId: string,
    sheetId: string,
    userId: string,
    dto: ReorderSheetColumnsDto,
  ) {
    const member = await this.support.getMemberOrThrow(circleId, userId);
    const requestedIds = dto.columnIds ?? [];

    // Read, validate and write inside one serializable transaction
    // (PR #255 review): a member adding or removing a column while
    // another reorders must not let the reorder validate against a stale
    // column set — the permutation is checked against the rows the
    // transaction itself reads, and a serialization conflict surfaces as
    // a retryable 409 instead of a partial write.
    const orderChanged = await this.runSheetTransaction(async (tx) => {
      const sheet = await tx.planningSheet.findFirst({
        where: { id: sheetId, circleId },
        include: { columns: true },
      });

      if (!sheet) {
        throw new NotFoundException('Không tìm thấy bảng kế hoạch');
      }

      const existingIds = sheet.columns.map((col) => col.id);
      const isExactPermutation =
        requestedIds.length === existingIds.length &&
        new Set(requestedIds).size === existingIds.length &&
        requestedIds.every((id) => existingIds.includes(id));
      if (!isExactPermutation) {
        throw new BadRequestException(
          'Thứ tự cột không hợp lệ: phải gồm đúng toàn bộ cột của bảng, không trùng lặp',
        );
      }

      const currentOrder = [...sheet.columns]
        .sort((a, b) => a.columnIndex - b.columnIndex)
        .map((col) => col.id);
      const changed = requestedIds.some((id, index) => id !== currentOrder[index]);
      if (!changed) {
        return false;
      }

      // (sheetId, columnIndex) is unique: park every column at a negative
      // index first so the final assignment can never collide mid-swap.
      for (let i = 0; i < requestedIds.length; i++) {
        await tx.sheetColumn.update({
          where: { id: requestedIds[i]! },
          data: { columnIndex: -1 - i },
        });
      }
      for (let i = 0; i < requestedIds.length; i++) {
        await tx.sheetColumn.update({
          where: { id: requestedIds[i]! },
          data: { columnIndex: i },
        });
      }

      await this.support.recordCollabActivity(tx, {
        circleId,
        entityType: 'PLANNING_SHEET',
        entityId: sheetId,
        actorUserId: userId,
        actorName: this.support.collabActorName(member),
        action: 'SHEET_COLUMNS_REORDERED',
        detail: {},
      });
      return true;
    });

    const updatedSheet = await this.getPlanningSheetById(circleId, sheetId, userId);
    if (orderChanged) {
      this.chatGateway?.broadcastSheetStructureUpdated(circleId, updatedSheet);
    }
    return updatedSheet;
  }

  async deleteSheetColumn(circleId: string, sheetId: string, columnId: string, userId: string) {
    await this.support.getMemberOrThrow(circleId, userId);
    await this.assertSheetInCircle(circleId, sheetId);

    const column = await this.prisma.sheetColumn.findFirst({
      where: { id: columnId, sheetId },
    });

    if (!column) {
      throw new NotFoundException('Không tìm thấy cột');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.sheetCell.deleteMany({
        where: { columnId },
      });

      await tx.sheetColumn.delete({
        where: { id: columnId },
      });

      const remainingCols = await tx.sheetColumn.findMany({
        where: { sheetId },
        orderBy: { columnIndex: 'asc' },
      });

      for (let i = 0; i < remainingCols.length; i++) {
        const col = remainingCols[i]!;
        if (col.columnIndex !== i) {
          await tx.sheetColumn.update({
            where: { id: col.id },
            data: { columnIndex: i },
          });
        }
      }
    });

    const updatedSheet = await this.getPlanningSheetById(circleId, sheetId, userId);
    this.chatGateway?.broadcastSheetStructureUpdated(circleId, updatedSheet);
    return updatedSheet;
  }

  async addSheetRow(circleId: string, sheetId: string, userId: string, dto: AddSheetRowDto) {
    const member = await this.support.getMemberOrThrow(circleId, userId);

    const sheet = await this.prisma.planningSheet.findFirst({
      where: { id: sheetId, circleId },
      include: {
        columns: true,
        rows: true,
      },
    });

    if (!sheet) {
      throw new NotFoundException('Không tìm thấy bảng kế hoạch');
    }

    const nextRowIndex = sheet.rows.length;
    await this.prisma.$transaction(async (tx) => {
      const newRow = await tx.sheetRow.create({
        data: {
          sheetId,
          rowIndex: nextRowIndex,
        },
      });

      for (const col of sheet.columns) {
        await tx.sheetCell.create({
          data: {
            rowId: newRow.id,
            columnId: col.id,
            cellValue: dto.cellValues?.[col.id] || '',
          },
        });
      }

      await this.support.recordCollabActivity(tx, {
        circleId,
        entityType: 'PLANNING_SHEET',
        entityId: sheetId,
        actorUserId: userId,
        actorName: this.support.collabActorName(member),
        action: 'SHEET_ROW_ADDED',
        detail: { rowIndex: nextRowIndex },
      });
    });

    const updatedSheet = await this.getPlanningSheetById(circleId, sheetId, userId);
    this.chatGateway?.broadcastSheetStructureUpdated(circleId, updatedSheet);
    return updatedSheet;
  }

  async deleteSheetRow(circleId: string, sheetId: string, rowId: string, userId: string) {
    const member = await this.support.getMemberOrThrow(circleId, userId);
    await this.assertSheetInCircle(circleId, sheetId);

    const row = await this.prisma.sheetRow.findFirst({
      where: { id: rowId, sheetId },
    });

    if (!row) {
      throw new NotFoundException('Không tìm thấy dòng');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.sheetCell.deleteMany({
        where: { rowId },
      });

      await tx.sheetRow.delete({
        where: { id: rowId },
      });

      const remainingRows = await tx.sheetRow.findMany({
        where: { sheetId },
        orderBy: { rowIndex: 'asc' },
      });

      for (let i = 0; i < remainingRows.length; i++) {
        const row = remainingRows[i]!;
        if (row.rowIndex !== i) {
          await tx.sheetRow.update({
            where: { id: row.id },
            data: { rowIndex: i },
          });
        }
      }

      await this.support.recordCollabActivity(tx, {
        circleId,
        entityType: 'PLANNING_SHEET',
        entityId: sheetId,
        actorUserId: userId,
        actorName: this.support.collabActorName(member),
        action: 'SHEET_ROW_DELETED',
        detail: { rowIndex: row.rowIndex },
      });
    });

    const updatedSheet = await this.getPlanningSheetById(circleId, sheetId, userId);
    this.chatGateway?.broadcastSheetStructureUpdated(circleId, updatedSheet);
    return updatedSheet;
  }

  async updateSheetCell(
    circleId: string,
    sheetId: string,
    cellId: string,
    userId: string,
    dto: UpdateSheetCellDto,
  ) {
    const member = await this.support.getMemberOrThrow(circleId, userId);
    await this.assertSheetInCircle(circleId, sheetId);

    const cell = await this.prisma.sheetCell.findUnique({
      where: { id: cellId },
      include: {
        row: true,
      },
    });

    if (!cell || cell.row.sheetId !== sheetId) {
      throw new NotFoundException('Không tìm thấy ô bảng tính');
    }

    const updatedCell = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.sheetCell.update({
        where: { id: cellId },
        data: {
          cellValue: dto.cellValue,
          lastEditedById: member.id,
        },
        include: {
          lastEditedBy: {
            include: {
              user: { select: PUBLIC_TOOL_USER_SELECT },
            },
          },
        },
      });

      if (dto.cellValue !== cell.cellValue) {
        const column = await tx.sheetColumn?.findUnique?.({
          where: { id: cell.columnId },
          select: { columnTitle: true },
        });
        await this.support.recordCollabActivity(tx, {
          circleId,
          entityType: 'PLANNING_SHEET',
          entityId: sheetId,
          actorUserId: userId,
          actorName: this.support.collabActorName(member),
          action: 'SHEET_CELL_UPDATED',
          detail: { columnId: cell.columnId, columnTitle: column?.columnTitle ?? '' },
        });
      }

      return updated;
    });

    this.chatGateway?.broadcastSheetCellUpdated(circleId, {
      circleId,
      sheetId,
      cellId,
      cellValue: dto.cellValue,
      lastEditedBy: updatedCell.lastEditedBy,
    });

    return updatedCell;
  }

  async sharePlanningSheet(circleId: string, sheetId: string, userId: string, channelId?: string) {
    const member = await this.support.getMemberOrThrow(circleId, userId);
    const sheet = await this.getPlanningSheetById(circleId, sheetId, userId);

    const memberCount = await this.prisma.circleMember.count({
      where: { circleId, status: MemberStatus.ACTIVE },
    });

    const summary = computePlanningSheetSummary(sheet as any, memberCount);

    let targetChannel = null;
    if (channelId) {
      targetChannel = await this.prisma.channel.findFirst({
        where: { id: channelId, circleId },
      });
    }
    if (!targetChannel) {
      targetChannel = await this.prisma.channel.findFirst({
        where: { circleId, name: 'general' },
      });
    }
    if (!targetChannel) {
      targetChannel = await this.prisma.channel.findFirst({
        where: { circleId },
      });
    }

    if (!targetChannel) {
      throw new NotFoundException('Không tìm thấy kênh trò chuyện để chia sẻ');
    }

    const payload: PlanningSheetMessagePayload = {
      type: 'PLANNING_SHEET',
      sheetId: sheet.id,
      title: sheet.title,
      templateType: sheet.templateType || 'custom',
      summaryText: summary.summaryText,
      completionPercent: summary.completionPercent,
      totalVnd: summary.totalVnd,
      splitPerPerson: summary.splitPerPerson,
      completedItems: summary.completedCheckboxes,
      totalItems: summary.totalCheckboxes,
    };

    const messageContent = `[PLANNING_SHEET]:${JSON.stringify(payload)}`;

    const message = await this.prisma.$transaction(async (tx) => {
      const created = await tx.message.create({
        data: {
          channelId: targetChannel.id,
          memberId: member.id,
          content: messageContent,
          type: 'TEXT',
        },
        include: {
          sender: {
            include: {
              user: { select: PUBLIC_TOOL_USER_SELECT },
            },
          },
        },
      });

      await this.support.recordCollabActivity(tx, {
        circleId,
        entityType: 'PLANNING_SHEET',
        entityId: sheetId,
        actorUserId: userId,
        actorName: this.support.collabActorName(member),
        action: 'SHEET_SHARED',
        detail: { title: sheet.title },
      });

      return created;
    });

    this.chatGateway?.broadcastNewMessage(targetChannel.id, message);
    return { success: true, messageId: message.id, channelId: targetChannel.id, payload };
  }

  async deletePlanningSheet(circleId: string, sheetId: string, userId: string) {
    const member = await this.support.getMemberOrThrow(circleId, userId);

    const sheet = await this.prisma.planningSheet.findFirst({
      where: { id: sheetId, circleId },
    });

    if (!sheet) {
      throw new NotFoundException('Không tìm thấy bảng kế hoạch');
    }

    if (sheet.createdById !== member.id && member.role !== 'OWNER') {
      throw new ForbiddenException('Chỉ người tạo hoặc chủ vòng tròn mới có quyền xóa bảng kế hoạch');
    }

    await this.prisma.planningSheet.delete({
      where: { id: sheetId },
    });

    this.chatGateway?.broadcastSheetDeleted(circleId, { circleId, sheetId });
    return { success: true };
  }

}
