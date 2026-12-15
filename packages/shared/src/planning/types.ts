export type SheetColumnType = 'text' | 'checkbox' | 'currency' | 'member' | 'status';

export const SHEET_COLUMN_TYPES: readonly SheetColumnType[] = [
  'text',
  'member',
  'currency',
  'checkbox',
  'status',
] as const;

export type PlanningTemplateType = 'trip' | 'expense' | 'packing' | 'task' | 'custom';

export const PLANNING_TEMPLATE_TYPES: readonly PlanningTemplateType[] = [
  'expense',
  'task',
  'trip',
  'packing',
  'custom',
] as const;

export const SELECTABLE_PLANNING_TEMPLATE_TYPES: readonly Exclude<PlanningTemplateType, 'custom'>[] = [
  'expense',
  'task',
  'trip',
  'packing',
] as const;

export interface PlanningTemplateColumn {
  columnTitle: string;
  columnType: SheetColumnType;
  columnConfig?: Record<string, unknown>;
}

export interface PlanningTemplateDefinition {
  type: PlanningTemplateType;
  titleKey: string;
  defaultTitle: string;
  descriptionKey: string;
  iconName: string;
  columns: PlanningTemplateColumn[];
  initialRows: Array<Record<number, string>>;
}

export interface PlanningSheetSummary {
  sheetId: string;
  title: string;
  templateType: PlanningTemplateType;
  totalVnd?: number;
  splitPerPerson?: number;
  totalCheckboxes?: number;
  completedCheckboxes?: number;
  completionPercent?: number;
  summaryText: string;
  totalRows: number;
}
