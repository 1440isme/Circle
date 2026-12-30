import { ModerationQueue } from '@/components/moderation/ModerationQueue';
import { requireAdmin } from '@/lib/admin-server';
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireAdmin(`/admin/moderation/${id}`);
  return <ModerationQueue caseId={id} />;
}
