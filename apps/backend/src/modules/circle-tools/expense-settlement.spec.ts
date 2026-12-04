import {
  ALL_EXPENSE_PARTICIPANTS,
  computeExpenseSettlement,
  computePlanningSheetSummary,
  encodeExpenseParticipantSelection,
  EXPENSE_SETTLEMENT_NOTES_METADATA_KEY,
  getExpenseMemberLabel,
  getExpenseParticipantIds,
} from '@circle/shared';

describe('planning expense settlement', () => {
  const members = [
    { id: 'member-1', displayName: 'An', aliases: ['An Nguyen'] },
    { id: 'member-2', displayName: 'Bình' },
    { id: 'member-3', displayName: 'Chi' },
  ];

  it('uses the selected Circle participants and each expense allocation group', () => {
    const sheet = {
      columns: [
        { id: 'item', columnTitle: 'Khoản chi' },
        { id: 'payer', columnTitle: 'Người trả', columnType: 'member' },
        { id: 'amount', columnTitle: 'Số tiền', columnType: 'currency' },
        { id: 'split', columnTitle: 'Phân chia', columnType: 'member' },
        { id: 'note', columnTitle: 'Ghi chú' },
      ],
      rows: [
        {
          cells: [
            { columnId: 'item', cellValue: 'Phòng' },
            { columnId: 'payer', cellValue: 'member:member-1' },
            { columnId: 'amount', cellValue: '10' },
            { columnId: 'split', cellValue: ALL_EXPENSE_PARTICIPANTS },
            { columnId: 'note', cellValue: 'Đặt trước' },
          ],
        },
        {
          cells: [
            { columnId: 'item', cellValue: 'Vé' },
            { columnId: 'payer', cellValue: 'member:member-2' },
            { columnId: 'amount', cellValue: '9' },
            { columnId: 'split', cellValue: encodeExpenseParticipantSelection(['member-1']) },
            { columnId: 'note', cellValue: 'Chỉ hai người đi' },
          ],
        },
      ],
    };
    const sheetWithNotes = {
      ...sheet,
      metadata: {
        [EXPENSE_SETTLEMENT_NOTES_METADATA_KEY]: {
          'member-1': 'Đã ứng tiền đặt phòng',
          'member-2': 'Không tham gia khoản vé',
        },
      },
    };
    const attendeeIds = getExpenseParticipantIds(
      { expenseParticipantIds: ['member-1', 'member-2', 'member-3'] },
      members,
    ).slice(0, 2);

    expect(
      computeExpenseSettlement(sheetWithNotes, members, attendeeIds, 'Chưa gán'),
    ).toEqual([
      {
        memberId: 'member-1',
        displayName: 'An',
        paid: 10,
        share: 14,
        balance: -4,
        notes: 'Đã ứng tiền đặt phòng',
      },
      {
        memberId: 'member-2',
        displayName: 'Bình',
        paid: 9,
        share: 5,
        balance: 4,
        notes: 'Không tham gia khoản vé',
      },
    ]);
  });

  it('defaults an unset or empty participant selection to the full Circle roster', () => {
    expect(getExpenseParticipantIds(undefined, members)).toEqual([
      'member-1',
      'member-2',
      'member-3',
    ]);
    expect(getExpenseParticipantIds({ expenseParticipantIds: [] }, members)).toEqual([
      'member-1',
      'member-2',
      'member-3',
    ]);
  });

  it('distributes indivisible VND remainders without losing money', () => {
    const sheet = {
      columns: [
        { id: 'payer', columnTitle: 'Paid by', columnType: 'member' },
        { id: 'amount', columnTitle: 'Amount', columnType: 'currency' },
        { id: 'split', columnTitle: 'Split', columnType: 'member' },
      ],
      rows: [
        {
          cells: [
            { columnId: 'payer', cellValue: 'An Nguyen' },
            { columnId: 'amount', cellValue: '1000' },
            { columnId: 'split', cellValue: 'All Circle Members' },
          ],
        },
      ],
    };

    const entries = computeExpenseSettlement(
      sheet,
      members,
      members.map((member) => member.id),
      'Chưa gán',
    );

    expect(entries.map((entry) => entry.share)).toEqual([334, 333, 333]);
    expect(entries.reduce((total, entry) => total + entry.share, 0)).toBe(1000);
    expect(entries[0]?.paid).toBe(1000);
  });

  it('keeps unresolved payers and stale split recipients in an unassigned settlement row', () => {
    const sheet = {
      columns: [
        { id: 'payer', columnTitle: 'Người trả', columnType: 'member' },
        { id: 'amount', columnTitle: 'Số tiền', columnType: 'currency' },
        { id: 'split', columnTitle: 'Phân chia', columnType: 'member' },
      ],
      rows: [
        {
          cells: [
            { columnId: 'payer', cellValue: 'member:member-3' },
            { columnId: 'amount', cellValue: '1000' },
            {
              columnId: 'split',
              cellValue: encodeExpenseParticipantSelection(['member-1', 'member-3']),
            },
          ],
        },
      ],
    };

    const entries = computeExpenseSettlement(
      sheet,
      members,
      ['member-1', 'member-2'],
      'Chưa gán',
    );

    expect(entries).toEqual([
      {
        memberId: 'member-1',
        displayName: 'An',
        paid: 0,
        share: 500,
        balance: -500,
        notes: '',
      },
      {
        memberId: 'member-2',
        displayName: 'Bình',
        paid: 0,
        share: 0,
        balance: 0,
        notes: '',
      },
      {
        memberId: '__UNASSIGNED_EXPENSE_SETTLEMENT__',
        displayName: 'Chưa gán',
        paid: 1000,
        share: 500,
        balance: 500,
        notes: '',
      },
    ]);
    expect(entries.reduce((total, entry) => total + entry.balance, 0)).toBe(0);
  });

  it('labels payer and split members outside the selected participant list as unassigned', () => {
    const labels = { allParticipants: 'Tất cả', unassigned: 'Chưa gán' };
    const attendeeIds = ['member-1', 'member-2'];

    expect(
      getExpenseMemberLabel('member:member-3', members, labels, undefined, attendeeIds),
    ).toBe('Chưa gán');
    expect(
      getExpenseMemberLabel(
        encodeExpenseParticipantSelection(['member-1', 'member-3']),
        members,
        labels,
        undefined,
        attendeeIds,
      ),
    ).toBe('An, Chưa gán');
  });

  it('excludes split selections from the total and average calculation', () => {
    const summary = computePlanningSheetSummary(
      {
        id: 'sheet-1',
        title: 'Quỹ nhóm',
        templateType: 'expense',
        columns: [
          { id: 'item', columnIndex: 0, columnTitle: 'Khoản chi' },
          { id: 'amount', columnIndex: 1, columnTitle: 'Số tiền', columnType: 'currency' },
          { id: 'split', columnIndex: 2, columnTitle: 'Phân chia', columnType: 'member' },
        ],
        rows: [
          {
            id: 'row-1',
            cells: [
              { columnId: 'item', cellValue: 'Vé xe' },
              { columnId: 'amount', cellValue: '900' },
              {
                columnId: 'split',
                cellValue: encodeExpenseParticipantSelection(['member-1', 'member-2']),
              },
            ],
          },
        ],
      },
      2,
    );

    expect(summary.totalVnd).toBe(900);
    expect(summary.splitPerPerson).toBe(450);
  });
});
