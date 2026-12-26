import { AdminUserDetails } from '@/components/admin/AdminWorkspace';
import { requireAdmin } from '@/lib/admin-server';

export default async function AdminUserPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireAdmin(`/admin/users/${encodeURIComponent(id)}`);
  return <AdminUserDetails id={id} />;
}
