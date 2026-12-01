import { parseVnd } from './summary';

export const EXPENSE_PARTICIPANTS_METADATA_KEY = 'expenseParticipantIds';
export const EXPENSE_SETTLEMENT_NOTES_METADATA_KEY = 'expenseSettlementNotes';
export const ALL_EXPENSE_PARTICIPANTS = '__ALL_EXPENSE_PARTICIPANTS__';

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
): string {
  const trimmedValue = value.trim();
  if (!trimmedValue) return labels.unassigned;
  if (isAllParticipantsValue(trimmedValue)) return labels.allParticipants;

  try {
    const parsedValue: unknown = JSON.parse(trimmedValue);
    if (Array.isArray(parsedValue) && parsedValue.every((item) => typeof item === 'string')) {
      return parsedValue
        .map((memberId) => members.find((member) => member.id === memberId)?.displayName)
        .filter((name): name is string => Boolean(name))
        .join(', ') || labels.unassigned;
    }
  } catch {
    // Legacy values are plain member names.
  }

  const memberId = resolveExpenseMemberId(trimmedValue, members, currentUserId);
  return members.find((member) => member.id === memberId)?.displayName || trimmedValue;
}

export function getExpenseSplitMemberIds(
  value: string,
  members: ExpenseMember[],
  attendeeIds: string[],
  currentUserId?: string,
): string[] {
  if (!value.trim() || isAllParticipantsValue(value)) return attendeeIds;

  try {
    const parsedValue: unknown = JSON.parse(value);
    if (Array.isArray(parsedValue) && parsedValue.every((item) => typeof item === 'string')) {
      const selectedIds = new Set(parsedValue);
      return attendeeIds.filter((memberId) => selectedIds.has(memberId));
    }
  } catch {
    // Legacy values are a single member name.
  }

  const memberId = resolveExpenseMemberId(value, members, currentUserId);
  return memberId && attendeeIds.includes(memberId) ? [memberId] : [];
}

export function computeExpenseSettlement(
  sheet: ExpenseSheetLike,
  members: ExpenseMember[],
  attendeeIds: string[],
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

    const payerId = resolveExpenseMemberId(
      getValue(payerColumn?.id),
      members,
      currentUserId,
    );
    if (payerId && selectedIds.has(payerId)) {
      paidByMemberId.set(payerId, (paidByMemberId.get(payerId) || 0) + amount);
    }

    const splitIds = getExpenseSplitMemberIds(
      getValue(splitColumn?.id),
      members,
      attendeeIds,
      currentUserId,
    );
    if (splitIds.length === 0) return;

    const baseShare = Math.floor(amount / splitIds.length);
    const remainder = amount % splitIds.length;

    splitIds.forEach((memberId, index) => {
      const share = baseShare + (index < remainder ? 1 : 0);
      shareByMemberId.set(memberId, (shareByMemberId.get(memberId) || 0) + share);
    });
  });

  return attendees.map((member) => {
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
}
