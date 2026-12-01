import {
  computePlanningSheetSummary,
  computeTripExpectedPerPerson,
} from '@circle/shared';

describe('planning trip budget', () => {
  const tripSheet = {
    id: 'trip-1',
    title: 'Đi Vũng Tàu',
    templateType: 'trip',
    columns: [
      { id: 'activity', columnTitle: 'Hoạt động' },
      { id: 'expected', columnTitle: 'Chi phí dự kiến' },
      { id: 'actual', columnTitle: 'Chi phí thực tế' },
      { id: 'notes', columnTitle: 'Ghi chú' },
    ],
    rows: [
      {
        cells: [
          { columnId: 'activity', cellValue: 'Di chuyển' },
          { columnId: 'expected', cellValue: '500000' },
          { columnId: 'actual', cellValue: '520000' },
          { columnId: 'notes', cellValue: 'Không chuyển ghi chú' },
        ],
      },
      {
        cells: [
          { columnId: 'activity', cellValue: 'Ăn trưa' },
          { columnId: 'expected', cellValue: '1200000' },
          { columnId: 'actual', cellValue: '' },
          { columnId: 'notes', cellValue: '' },
        ],
      },
    ],
  };

  it('calculates the expected average from selected participants only', () => {
    expect(computeTripExpectedPerPerson(tripSheet, 4)).toBe(425000);
    expect(computeTripExpectedPerPerson(tripSheet, 0)).toBe(0);
  });

  it('keeps actual costs out of the itinerary estimate summary', () => {
    const summary = computePlanningSheetSummary(
      {
        ...tripSheet,
        columns: tripSheet.columns.map((column, columnIndex) => ({
          ...column,
          columnIndex,
          columnType: column.columnTitle.includes('Chi phí') ? 'currency' : 'text',
        })),
        rows: tripSheet.rows.map((row, rowIndex) => ({ ...row, id: `row-${rowIndex}` })),
      },
      4,
    );

    expect(summary.totalVnd).toBe(1700000);
    expect(summary.splitPerPerson).toBe(425000);
    expect(summary.summaryText).toBe('Dự kiến: 1.700.000đ • 425.000đ/người');
  });

});
