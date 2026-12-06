import { PlanningTemplateDefinition } from './types';
import { ALL_EXPENSE_PARTICIPANTS } from './expense-settlement';

type LocalizedValue = { en: string; vi: string };
type LocalizedPlanningTemplateDefinition = Omit<
  PlanningTemplateDefinition,
  'defaultTitle' | 'columns' | 'initialRows'
> & {
  defaultTitle: LocalizedValue;
  columns: Array<
    Omit<PlanningTemplateDefinition['columns'][number], 'columnTitle'> & {
      columnTitle: LocalizedValue;
    }
  >;
  initialRows: Array<Record<number, string | LocalizedValue>>;
};

const localized = (en: string, vi: string): LocalizedValue => ({ en, vi });

const PLANNING_TEMPLATE_DEFINITIONS: Record<string, LocalizedPlanningTemplateDefinition> = {
  expense: {
    type: 'expense',
    titleKey: 'tools.planning.templates.expense.title',
    defaultTitle: localized('Expense Summary', 'Thống kê chi tiêu'),
    descriptionKey: 'tools.planning.templates.expense.desc',
    iconName: 'wallet',
    columns: [
      { columnTitle: localized('Expense', 'Khoản chi'), columnType: 'text' },
      { columnTitle: localized('Paid by', 'Người trả'), columnType: 'member' },
      { columnTitle: localized('Amount', 'Số tiền'), columnType: 'currency', columnConfig: { currency: 'VND' } },
      { columnTitle: localized('Split', 'Phân chia'), columnType: 'member' },
      { columnTitle: localized('Notes', 'Ghi chú'), columnType: 'text' },
    ],
    initialRows: [
      {
        0: localized('Homestay room (2 nights)', 'Tiền phòng homestay (2 đêm)'),
        1: 'Me',
        2: '2400000',
        3: ALL_EXPENSE_PARTICIPANTS,
        4: localized('50% deposit paid', 'Đã đặt cọc 50%'),
      },
      {
        0: localized('Food & drinks', 'Thực phẩm & nước uống'),
        1: 'Me',
        2: '1350000',
        3: ALL_EXPENSE_PARTICIPANTS,
        4: localized('Bought at a supermarket', 'Mua tại siêu thị'),
      },
      {
        0: localized('Tickets & vehicle rental', 'Vé tham quan & thuê xe'),
        1: 'Me',
        2: '750000',
        3: ALL_EXPENSE_PARTICIPANTS,
        4: localized('3 motorbikes for 2 days', 'Thuê 3 xe máy trong 2 ngày'),
      },
    ],
  },
  packing: {
    type: 'packing',
    titleKey: 'tools.planning.templates.packing.title',
    defaultTitle: localized('Packing Checklist', 'Danh sách đồ dùng'),
    descriptionKey: 'tools.planning.templates.packing.desc',
    iconName: 'check-square',
    columns: [
      { columnTitle: localized('Item', 'Đồ cần mang'), columnType: 'text' },
      { columnTitle: localized('Quantity', 'Số lượng'), columnType: 'text' },
      { columnTitle: localized('Assignee', 'Người phụ trách'), columnType: 'member' },
      { columnTitle: localized('Ready', 'Đã chuẩn bị'), columnType: 'checkbox' },
      { columnTitle: localized('Notes', 'Ghi chú'), columnType: 'text' },
    ],
    initialRows: [
      {
        0: localized('4-person tent', 'Lều cắm trại 4 người'),
        1: localized('2 tents', '2 chiếc'),
        2: 'Me',
        3: 'true',
        4: localized('Bring a waterproof groundsheet', 'Kèm bạt lót chống thấm'),
      },
      {
        0: localized('Grill & stainless-steel grate', 'Bếp nướng & vỉ inox'),
        1: localized('1 set', '1 bộ'),
        2: 'Me',
        3: 'false',
        4: localized('Pack charcoal tongs', 'Nhớ mang kẹp gắp than'),
      },
      {
        0: localized('Low-smoke charcoal', 'Than không khói'),
        1: '5 kg',
        2: 'Me',
        3: 'true',
        4: localized('Packed into bags', 'Đã chia túi'),
      },
      {
        0: localized('First-aid kit', 'Hộp sơ cứu'),
        1: localized('1 kit', '1 hộp'),
        2: 'Me',
        3: 'false',
        4: localized(
          'Bandages, medicated oil, fever medicine',
          'Băng cá nhân, dầu gió, thuốc hạ sốt',
        ),
      },
    ],
  },
  trip: {
    type: 'trip',
    titleKey: 'tools.planning.templates.trip.title',
    defaultTitle: localized('Activity Itinerary', 'Lịch trình hoạt động'),
    descriptionKey: 'tools.planning.templates.trip.desc',
    iconName: 'compass',
    columns: [
      { columnTitle: localized('Date', 'Ngày'), columnType: 'date' },
      { columnTitle: localized('Time', 'Thời gian'), columnType: 'text' },
      { columnTitle: localized('Location', 'Địa điểm'), columnType: 'text' },
      { columnTitle: localized('Activity', 'Hoạt động'), columnType: 'text' },
      { columnTitle: localized('Estimated', 'Dự kiến'), columnType: 'currency', columnConfig: { currency: 'VND' } },
      { columnTitle: localized('Actual', 'Thực tế'), columnType: 'currency', columnConfig: { currency: 'VND' } },
      { columnTitle: localized('Notes', 'Ghi chú'), columnType: 'text' },
    ],
    initialRows: [
      {
        0: '2026-12-05',
        1: localized('6:00–8:30 AM', '06:00–08:30'),
        2: localized('Ho Chi Minh City → Vung Tau', 'TP.HCM → Vũng Tàu'),
        3: localized('Meet up and depart by motorbike', 'Tập trung, xuất phát bằng xe máy'),
        4: '500000',
        5: '450000',
        6: localized('Estimated group fuel cost', 'Ước tính tiền xăng cho cả nhóm'),
      },
      {
        0: '2026-12-05',
        1: localized('9:00–11:30 AM', '09:00–11:30'),
        2: localized('Back Beach', 'Bãi Sau'),
        3: localized('Swim and take group photos', 'Tắm biển, chụp ảnh nhóm'),
        4: '0',
        5: '0',
        6: localized('Free', 'Không mất phí'),
      },
      {
        0: '2026-12-05',
        1: localized('12:00–2:00 PM', '12:00–14:00'),
        2: localized('Ganh Hao Restaurant', 'Quán Gành Hào'),
        3: localized('Seafood lunch', 'Ăn trưa hải sản'),
        4: '2000000',
        5: '1850000',
        6: localized('Group estimate; reserve a table', 'Dự kiến cho cả nhóm, nên đặt bàn'),
      },
      {
        0: '2026-12-05',
        1: localized('2:30–5:00 PM', '14:30–17:00'),
        2: localized('Nghinh Phong Cape', 'Mũi Nghinh Phong'),
        3: localized(
          'Watch the sunset and have a barbecue',
          'Ngắm hoàng hôn và nướng BBQ',
        ),
        4: '1200000',
        5: '1200000',
        6: localized('Food and barbecue supplies', 'Chi phí đồ ăn và vật dụng BBQ'),
      },
    ],
  },
  task: {
    type: 'task',
    titleKey: 'tools.planning.templates.task.title',
    defaultTitle: localized('Task Assignment', 'Phân công nhiệm vụ'),
    descriptionKey: 'tools.planning.templates.task.desc',
    iconName: 'layout-list',
    columns: [
      { columnTitle: localized('Task', 'Đầu việc'), columnType: 'text' },
      { columnTitle: localized('Assignee', 'Người thực hiện'), columnType: 'member' },
      { columnTitle: localized('Due date', 'Hạn chót'), columnType: 'date' },
      { columnTitle: localized('Status', 'Trạng thái'), columnType: 'status' },
      { columnTitle: localized('Notes', 'Ghi chú'), columnType: 'text' },
    ],
    initialRows: [
      {
        0: localized('Design the interface', 'Thiết kế giao diện'),
        1: 'Me',
        2: '2026-11-20',
        3: 'done',
        4: localized('Final Figma design', 'Figma bản hoàn chỉnh'),
      },
      {
        0: localized('Build the API', 'Xây dựng API'),
        1: 'Me',
        2: '2026-11-22',
        3: 'in_progress',
        4: localized('Finish the endpoints', 'Hoàn thiện các endpoint'),
      },
      {
        0: localized('Integrate web and mobile', 'Tích hợp Web và Mobile'),
        1: 'Me',
        2: '2026-11-24',
        3: 'in_progress',
        4: localized('Keep core flows in sync', 'Đồng bộ luồng chính'),
      },
      {
        0: localized('Test and release', 'Kiểm thử và phát hành'),
        1: 'Me',
        2: '2026-11-26',
        3: 'todo',
        4: localized('Complete pre-release checks', 'Kiểm tra trước khi phát hành'),
      },
    ],
  },
  custom: {
    type: 'custom',
    titleKey: 'tools.planning.templates.custom.title',
    defaultTitle: localized('Custom Table', 'Bảng tùy chỉnh'),
    descriptionKey: 'tools.planning.templates.custom.desc',
    iconName: 'sparkles',
    columns: [
      { columnTitle: localized('Item', 'Hạng mục'), columnType: 'text' },
      { columnTitle: localized('Assignee', 'Người phụ trách'), columnType: 'member' },
      { columnTitle: localized('Status', 'Trạng thái'), columnType: 'status' },
      { columnTitle: localized('Notes', 'Ghi chú'), columnType: 'text' },
    ],
    initialRows: [
      {
        0: localized('Item 1', 'Hạng mục 1'),
        1: 'Me',
        2: 'todo',
        3: localized('Define requirements', 'Xác định yêu cầu'),
      },
      {
        0: localized('Item 2', 'Hạng mục 2'),
        1: 'Me',
        2: 'todo',
        3: localized('Agree on a deadline', 'Thống nhất thời hạn'),
      },
      {
        0: localized('Item 3', 'Hạng mục 3'),
        1: 'Me',
        2: 'in_progress',
        3: localized('In progress', 'Đang thực hiện'),
      },
    ],
  },
};

export function getPlanningTemplate(
  templateType: string,
  locale: 'vi' | 'en' = 'vi',
): PlanningTemplateDefinition {
  const template =
    PLANNING_TEMPLATE_DEFINITIONS[templateType] || PLANNING_TEMPLATE_DEFINITIONS.custom;
  if (!template) {
    throw new Error('Custom planning template is not defined');
  }

  return {
    ...template,
    defaultTitle: template.defaultTitle[locale],
    columns: template.columns.map((column) => ({
      ...column,
      columnTitle: column.columnTitle[locale],
    })),
    initialRows: template.initialRows.map((row) => {
      const localizedRow: Record<number, string> = {};
      for (const [columnIndex, value] of Object.entries(row)) {
        localizedRow[Number(columnIndex)] =
          typeof value === 'string' ? value : value[locale];
      }
      return localizedRow;
    }),
  };
}

export const PLANNING_TEMPLATES: Record<string, PlanningTemplateDefinition> = {};
for (const templateType of Object.keys(PLANNING_TEMPLATE_DEFINITIONS)) {
  PLANNING_TEMPLATES[templateType] = getPlanningTemplate(templateType, 'vi');
}
