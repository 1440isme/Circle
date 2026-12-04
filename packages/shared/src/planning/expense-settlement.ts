import { parseVnd } from './summary';

export const EXPENSE_PARTICIPANTS_METADATA_KEY = 'expenseParticipantIds';
export const EXPENSE_SETTLEMENT_NOTES_METADATA_KEY = 'expenseSettlementNotes';
export const ALL_EXPENSE_PARTICIPANTS = '__ALL_EXPENSE_PARTICIPANTS__';
export const UNASSIGNED_EXPENSE_SETTLEMENT_ID = '__UNASSIGNED_EXPENSE_SETTLEMENT__';

export interface ExpenseMember {
  id: string;
  displayName: string;
  aliases?: Array<string | null | undefined>;
}

interface ExpenseSheetLike {
  metadata?: Record<string, unknown> | null;
  columns: Array<{
    id: string;
    columnTitle: string;
    columnType?: string;
  }>;
  rows: Array<{
    cells: Array<{ columnId: string; cellValue: string }>;
  }>;
}

export interface ExpenseSettlementEntry {
  memberId: string;
  displayName: string;
  paid: number;
  share: number;
  balance: number;
  notes: string;
}

const normalize = (value: string) => value.trim().toLocaleLowerCase();

export function isExpenseSplitColumn(column: { columnTitle: string }): boolean {
  const title = normalize(column.columnTitle);
  return title.includes('phân chia') || title.includes('split');
}

export function isExpensePayerColumn(column: { columnTitle: string }): boolean {
  const title = normalize(column.columnTitle);
  return title.includes('người trả') || title.includes('paid by') || title.includes('payer');
}

export function getExpenseParticipantIds(
  metadata: Record<string, unknown> | null | undefined,
  members: ExpenseMember[],
): string[] {
  const savedIds = metadata?.[EXPENSE_PARTICIPANTS_METADATA_KEY];
  if (!Array.isArray(savedIds) || savedIds.length === 0) {
    return members.map((member) => member.id);
  }

  const savedIdSet = new Set(savedIds.filter((id): id is string => typeof id === 'string'));
  return members.filter((member) => savedIdSet.has(member.id)).map((member) => member.id);
}

export function getExpenseSettlementNotes(
  metadata: Record<string, unknown> | null | undefined,
): Record<string, string> {
  const savedNotes = metadata?.[EXPENSE_SETTLEMENT_NOTES_METADATA_KEY];
  if (!savedNotes || typeof savedNotes !== 'object' || Array.isArray(savedNotes)) return {};

  const noteMap = savedNotes as Record<string, unknown>;
  return Object.entries(noteMap).reduce<Record<string, string>>((notes, [memberId, note]) => {
    if (typeof note === 'string') notes[memberId] = note;
    return notes;
  }, {});
}

export function encodeExpenseMemberValue(memberId: string): string {
  return `member:${memberId}`;
}

export function encodeExpenseParticipantSelection(memberIds: string[]): string {
  return JSON.stringify([...new Set(memberIds)]);
}

function isAllParticipantsValue(value: string): boolean {
  const normalizedValue = normalize(value);
  return (
    normalizedValue === normalize(ALL_EXPENSE_PARTICIPANTS) ||
    normalizedValue === 'tất cả' ||
    normalizedValue === 'tất cả thành viên' ||
    normalizedValue === 'all' ||
    normalizedValue === 'all members' ||
    normalizedValue === 'all circle members'
  );
}

export function resolveExpenseMemberId(
  value: string,
  members: ExpenseMember[],
  currentUserId?: string,
): string | null {
  const normalizedValue = normalize(value);
  if (normalizedValue === 'tôi' || normalizedValue === 'me') return currentUserId || null;

  const storedId = value.startsWith('member:') ? value.slice('member:'.length) : value;
  const memberById = members.find((member) => member.id === storedId);
  if (memberById) return memberById.id;

  const memberByName = members.find((member) =>
    [member.displayName, ...(member.aliases || [])].some(
      (alias) => typeof alias === 'string' && normalize(alias) === normalizedValue,
    ),
  );
  return memberByName?.id || null;
}

export function getExpenseMemberLabel(
  value: string,
  members: ExpenseMember[],
  labels: { allParticipants: string; unassigned: string },
  currentUserId?: string,
  allowedMemberIds?: string[],
): string {
  const trimmedValue = value.trim();
  if (!trimmedValue) return labels.unassigned;
  if (isAllParticipantsValue(trimmedValue)) return labels.allParticipants;

  try {
    const parsedValue: unknown = JSON.parse(trimmedValue);
    if (Array.isArray(parsedValue) && parsedValue.every((item) => typeof item === 'string')) {
      const allowedIds = allowedMemberIds ? new Set(allowedMemberIds) : null;
      const names = parsedValue
        .map((memberId) => members.find((member) => member.id === memberId))
        .filter(
          (member): member is ExpenseMember =>
            member !== undefined && (!allowedIds || allowedIds.has(member.id)),
        )
        .map((member) => member.displayName);
      const hasUnassigned = parsedValue.some((memberId) => {
        const member = members.find((candidate) => candidate.id === memberId);
        return !member || Boolean(allowedIds && !allowedIds.has(memberId));
      });
      return [...names, ...(hasUnassigned ? [labels.unassigned] : [])].join(', ') || labels.unassigned;
    }
  } catch {
    // Legacy values are plain member names.
  }

  const memberId = resolveExpenseMemberId(trimmedValue, members, currentUserId);
  const member = members.find((candidate) => candidate.id === memberId);
  if (allowedMemberIds && (!member || !allowedMemberIds.includes(member.id))) {
    return labels.unassigned;
  }
  return member?.displayName || trimmedValue;
}

interface ExpenseSplitSelection {
  memberIds: string[];
  unassignedCount: number;
}

function getExpenseSplitSelection(
  value: string,
  members: ExpenseMember[],
  attendeeIds: string[],
  currentUserId?: string,
): ExpenseSplitSelection {
  if (!value.trim() || isAllParticipantsValue(value)) {
    return { memberIds: attendeeIds, unassignedCount: 0 };
  }

  try {
    const parsedValue: unknown = JSON.parse(value);
    if (Array.isArray(parsedValue) && parsedValue.every((item) => typeof item === 'string')) {
      const selectedIds = new Set(parsedValue);
      const selectedAttendeeIds = attendeeIds.filter((memberId) => selectedIds.has(memberId));
      const unassignedCount = [...selectedIds].filter((memberId) => !attendeeIds.includes(memberId)).length;
      return {
        memberIds: selectedAttendeeIds,
        unassignedCount: unassignedCount || (selectedIds.size === 0 ? 1 : 0),
      };
    }
  } catch {
    // Legacy values are a single member name.
  }

  const memberId = resolveExpenseMemberId(value, members, currentUserId);
  return memberId && attendeeIds.includes(memberId)
    ? { memberIds: [memberId], unassignedCount: 0 }
    : { memberIds: [], unassignedCount: 1 };
}

export function getExpenseSplitMemberIds(
  value: string,
  members: ExpenseMember[],
  attendeeIds: string[],
  currentUserId?: string,
): string[] {
  return getExpenseSplitSelection(value, members, attendeeIds, currentUserId).memberIds;
}

export function computeExpenseSettlement(
  sheet: ExpenseSheetLike,
  members: ExpenseMember[],
  attendeeIds: string[],
  unassignedLabel: string,
  currentUserId?: string,
): ExpenseSettlementEntry[] {
  const selectedIds = new Set(attendeeIds);
  const attendees = members.filter((member) => selectedIds.has(member.id));
  const columns = sheet.columns || [];
  const isCurrencyColumn = (column: ExpenseSheetLike['columns'][number]) => {
    const title = normalize(column.columnTitle);
    return (
      column.columnType === 'currency' ||
      title.includes('tiền') ||
      title.includes('đã chi') ||
      title.includes('chi phí') ||
      title === 'chi' ||
      title.includes('amount') ||
      title.includes('price') ||
      title.includes('cost') ||
      title.includes('phí') ||
      title.includes('expense amount')
    );
  };
  const currencyColumns = columns.filter(isCurrencyColumn);
  const payerColumn = columns.find(isExpensePayerColumn);
  const splitColumn = columns.find(isExpenseSplitColumn);
  const paidByMemberId = new Map<string, number>();
  const shareByMemberId = new Map<string, number>();
  const notesByMemberId = getExpenseSettlementNotes(sheet.metadata);

  (sheet.rows || []).forEach((row) => {
    const cellValues = new Map(row.cells.map((cell) => [cell.columnId, cell.cellValue]));
    const getValue = (columnId: string | undefined) =>
      columnId ? cellValues.get(columnId) || '' : '';
    const amount = currencyColumns.reduce(
      (total, column) => total + parseVnd(getValue(column.id)),
      0,
    );
    if (amount <= 0) return;

    const payerId = resolveExpenseMemberId(getValue(payerColumn?.id), members, currentUserId);
    const paidById =
      payerId && selectedIds.has(payerId) ? payerId : UNASSIGNED_EXPENSE_SETTLEMENT_ID;
    paidByMemberId.set(paidById, (paidByMemberId.get(paidById) || 0) + amount);

    const splitSelection = getExpenseSplitSelection(
      getValue(splitColumn?.id),
      members,
      attendeeIds,
      currentUserId,
    );
    const splitIds = splitSelection.memberIds;
    const unassignedCount = Math.max(
      splitSelection.unassignedCount,
      splitIds.length === 0 ? 1 : 0,
    );
    const splitCount = splitIds.length + unassignedCount;

    const baseShare = Math.floor(amount / splitCount);
    const remainder = amount % splitCount;

    splitIds.forEach((memberId, index) => {
      const share = baseShare + (index < remainder ? 1 : 0);
      shareByMemberId.set(memberId, (shareByMemberId.get(memberId) || 0) + share);
    });

    for (let index = splitIds.length; index < splitCount; index += 1) {
      const share = baseShare + (index < remainder ? 1 : 0);
      shareByMemberId.set(
        UNASSIGNED_EXPENSE_SETTLEMENT_ID,
        (shareByMemberId.get(UNASSIGNED_EXPENSE_SETTLEMENT_ID) || 0) + share,
      );
    }
  });

  const entries = attendees.map((member) => {
    const paid = paidByMemberId.get(member.id) || 0;
    const share = shareByMemberId.get(member.id) || 0;
    return {
      memberId: member.id,
      displayName: member.displayName,
      paid,
      share,
      balance: paid - share,
      notes: notesByMemberId[member.id] || '',
    };
  });

  const unassignedPaid = paidByMemberId.get(UNASSIGNED_EXPENSE_SETTLEMENT_ID) || 0;
  const unassignedShare = shareByMemberId.get(UNASSIGNED_EXPENSE_SETTLEMENT_ID) || 0;
  if (unassignedPaid > 0 || unassignedShare > 0) {
    entries.push({
      memberId: UNASSIGNED_EXPENSE_SETTLEMENT_ID,
      displayName: unassignedLabel,
      paid: unassignedPaid,
      share: unassignedShare,
      balance: unassignedPaid - unassignedShare,
      notes: notesByMemberId[UNASSIGNED_EXPENSE_SETTLEMENT_ID] || '',
    });
  }

  return entries;
}

/**
 * Extracts expense rows from a trip itinerary sheet so opening/creating
 * a linked expense sheet carries over all activities and amounts.
 */
export function buildTripExpenseInitialRows(
  tripSheet: ExpenseSheetLike,
): Array<Record<number, string>> {
  const columns = tripSheet.columns || [];
  const rows = tripSheet.rows || [];
  if (columns.length === 0 || rows.length === 0) {
    return [{ 0: '', 1: '', 2: '', 3: ALL_EXPENSE_PARTICIPANTS, 4: '' }];
  }

  const findColByKeywords = (keywords: string[]) =>
    columns.find((col) => {
      const title = normalize(col.columnTitle);
      return keywords.some((kw) => title.includes(kw));
    });

  const activityCol =
    findColByKeywords(['hoạt động', 'activity', 'hạng mục', 'mục']) ||
    columns.find((col) => col.columnType !== 'date' && col.columnType !== 'currency');
  const locationCol = findColByKeywords(['địa điểm', 'location']);
  const actualCostCol = findColByKeywords(['thực tế', 'actual']);
  const estimatedCostCol = findColByKeywords(['dự kiến', 'estimated']);
  const fallbackCurrencyCol = columns.find((col) => col.columnType === 'currency');
  const notesCol = findColByKeywords(['ghi chú', 'note']);

  const mapped: Array<Record<number, string>> = [];
  for (const row of rows) {
    const cellMap = new Map(row.cells.map((c) => [c.columnId, c.cellValue || '']));
    const activityVal = activityCol ? cellMap.get(activityCol.id)?.trim() || '' : '';
    const locationVal = locationCol ? cellMap.get(locationCol.id)?.trim() || '' : '';
    const itemTitle =
      activityVal && locationVal && activityCol?.id !== locationCol?.id
        ? `${activityVal} (${locationVal})`
        : activityVal || locationVal;

    const actualNum = actualCostCol ? parseVnd(cellMap.get(actualCostCol.id)) : 0;
    const estNum = estimatedCostCol ? parseVnd(cellMap.get(estimatedCostCol.id)) : 0;
    const fallbackNum = fallbackCurrencyCol ? parseVnd(cellMap.get(fallbackCurrencyCol.id)) : 0;
    const amount = actualNum > 0 ? actualNum : estNum > 0 ? estNum : fallbackNum;
    const noteVal = notesCol ? cellMap.get(notesCol.id)?.trim() || '' : '';

    if (!itemTitle && amount <= 0 && !noteVal) continue;
    mapped.push({
      0: itemTitle,
      1: amount > 0 ? String(amount) : '',
      2: '',
      3: ALL_EXPENSE_PARTICIPANTS,
      4: noteVal,
    });
  }

  return mapped.length > 0
    ? mapped
    : [{ 0: '', 1: '', 2: '', 3: ALL_EXPENSE_PARTICIPANTS, 4: '' }];
}
