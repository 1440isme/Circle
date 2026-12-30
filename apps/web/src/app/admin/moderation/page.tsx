import { ModerationQueue } from '@/components/moderation/ModerationQueue';
import { requireAdmin } from '@/lib/admin-server';

export default async function AdminModeration({ searchParams: params }: { searchParams: Promise<{ status?: string }> }) {
  const searchParams = await params;
  await requireAdmin('/admin/moderation');
  return <ModerationQueue showAllStatuses={searchParams.status === 'all'} />;
}
