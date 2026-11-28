import { AdminUserDetails } from '@/components/admin/AdminWorkspace';
import { requireAdmin } from '@/lib/admin-server';

export default async function AdminUserPage({ params }: { params: { id: string } }) {
  await requireAdmin(`/admin/users/${encodeURIComponent(params.id)}`);
  return <AdminUserDetails id={params.id} />;
}
