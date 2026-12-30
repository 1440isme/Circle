import { AdminCircleDetails } from '@/components/admin/AdminWorkspace';
import { requireAdmin } from '@/lib/admin-server';
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireAdmin(`/admin/circles/${id}`);
  return <AdminCircleDetails id={id} />;
}
