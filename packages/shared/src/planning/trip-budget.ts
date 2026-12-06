import { parseVnd } from './summary';

export interface TripBudgetSheetLike {
  id: string;
  columns: Array<{
    id: string;
    columnTitle: string;
  }>;
  rows: Array<{
    cells: Array<{
      columnId: string;
      cellValue: string;
    }>;
  }>;
}

function findColumn(
  sheet: TripBudgetSheetLike,
  matches: (normalizedTitle: string) => boolean,
) {
  return sheet.columns.find((column) => matches(column.columnTitle.trim().toLocaleLowerCase()));
}

export function computeTripExpectedPerPerson(
  sheet: TripBudgetSheetLike,
  participantCount: number,
): number {
  if (!Number.isFinite(participantCount) || participantCount <= 0) return 0;

  const expectedColumn = findColumn(sheet, (title) =>
    title.includes('dự kiến') || title.includes('estimated'),
  );
  if (!expectedColumn) return 0;

  const expectedTotal = sheet.rows.reduce((total, row) => {
    const cell = row.cells.find((item) => item.columnId === expectedColumn.id);
    return total + parseVnd(cell?.cellValue);
  }, 0);

  return Math.round(expectedTotal / participantCount);
}
