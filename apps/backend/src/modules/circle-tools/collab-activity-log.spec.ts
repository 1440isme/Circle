import { formatCollabActivityLog } from '@circle/shared';
import { vi, en } from '@circle/shared';

const tVi = { collab: (vi as any).collab };
const tEn = { collab: (en as any).collab };

function entry(partial: Record<string, unknown>) {
  return {
    id: `id-${Math.random()}`,
    entityType: 'POLL',
    entityId: 'entity-1',
    actorUserId: 'user-1',
    actorName: 'An',
    createdAt: '2026-12-02T03:00:00.000Z',
    ...partial,
  } as any;
}

describe('collab activity log formatting (issue #148)', () => {
  it('keeps one line per action even when the same member acts twice', () => {
    const lines = formatCollabActivityLog(
      [
        entry({ id: 'a1', action: 'POLL_VOTED', detail: { optionText: 'A' } }),
        entry({ id: 'a2', action: 'POLL_VOTED', detail: { optionText: 'B' } }),
      ],
      { t: tVi, currentUserId: 'someone-else', locale: 'vi' },
    );
    expect(lines).toHaveLength(2);
    expect(lines[0]!.text).toBe('An đã bình chọn cho "A"');
    expect(lines[1]!.text).toBe('An đã bình chọn cho "B"');
  });

  it('uses the "Bạn" template for the current user', () => {
    const lines = formatCollabActivityLog(
      [entry({ id: 'a1', action: 'POLL_VOTED', detail: { optionText: 'A' } })],
      { t: tVi, currentUserId: 'user-1', locale: 'vi' },
    );
    expect(lines[0]!.text).toBe('Bạn đã bình chọn cho "A"');
  });

  it('records every RSVP change as its own line', () => {
    const lines = formatCollabActivityLog(
      [
        entry({ id: 'r1', action: 'EVENT_RSVP', detail: { status: 'YES' } }),
        entry({ id: 'r2', action: 'EVENT_RSVP', detail: { status: 'NO' } }),
      ],
      { t: tVi, currentUserId: 'someone-else', locale: 'vi', eventTitle: 'Họp nhóm' },
    );
    expect(lines).toHaveLength(2);
    expect(lines[0]!.text).toContain('tham gia');
    expect(lines[1]!.text).toContain('từ chối');
    expect(lines[0]!.text).toContain('"Họp nhóm"');
  });

  it('renders deadline changes and removals', () => {
    const changed = formatCollabActivityLog(
      [
        entry({
          id: 'd1',
          action: 'POLL_DEADLINE_CHANGED',
          actorUserId: null,
          actorName: null,
          detail: { deadline: '2026-12-05T10:00:00.000Z' },
        }),
      ],
      { t: tVi, locale: 'vi' },
    );
    expect(changed[0]!.text).toContain('Hạn bình chọn đã được đổi thành');

    const removed = formatCollabActivityLog(
      [entry({ id: 'd2', action: 'POLL_DEADLINE_CHANGED', detail: { deadline: null } })],
      { t: tVi, locale: 'vi' },
    );
    expect(removed[0]!.text).toBe('Hạn bình chọn đã được gỡ bỏ');
  });

  it('renders planning sheet actions', () => {
    const lines = formatCollabActivityLog(
      [
        entry({ id: 's1', action: 'SHEET_SHARED', detail: { title: 'Quỹ lớp' } }),
        entry({ id: 's2', action: 'SHEET_CELL_UPDATED', detail: { columnTitle: 'Đã chi' } }),
        entry({ id: 's3', action: 'SHEET_ROW_ADDED', detail: {} }),
        entry({ id: 's4', action: 'SHEET_ROW_DELETED', detail: {} }),
        entry({ id: 's5', action: 'SHEET_RENAMED', detail: { title: 'Quỹ lớp 2026' } }),
      ],
      { t: tVi, currentUserId: 'someone-else', locale: 'vi' },
    );
    expect(lines.map((line) => line.text)).toEqual([
      'An đã chia sẻ bảng kế hoạch "Quỹ lớp"',
      'An đã cập nhật ô "Đã chi"',
      'An đã thêm một dòng mới',
      'An đã xóa một dòng',
      'An đã đổi tên bảng thành "Quỹ lớp 2026"',
    ]);
  });

  it('drops unknown actions and renders English lines', () => {
    const lines = formatCollabActivityLog(
      [
        entry({ id: 'x1', action: 'SOMETHING_ELSE', detail: {} }),
        entry({ id: 'x2', action: 'POLL_VOTED', detail: { optionText: 'A' } }),
      ],
      { t: tEn, currentUserId: 'someone-else', locale: 'en' },
    );
    expect(lines).toHaveLength(1);
    expect(lines[0]!.text).toBe('An voted for "A"');
  });
});
