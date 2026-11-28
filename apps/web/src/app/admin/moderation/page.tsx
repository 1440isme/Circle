import { ModerationQueue } from '@/components/moderation/ModerationQueue';
import { requireAdmin } from '@/lib/admin-server';

export default async function AdminModeration({ searchParams }: { searchParams: { status?: string } }) {
  await requireAdmin('/admin/moderation');
  return <ModerationQueue showAllStatuses={searchParams.status === 'all'} />;
}
