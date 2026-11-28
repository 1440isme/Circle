import { AdminWorkspace } from '@/components/admin/AdminWorkspace';
import { requireAdmin } from '@/lib/admin-server';

export default async function AdminSection() {
  await requireAdmin('/admin/users');
  return <AdminWorkspace section="users" />;
}
