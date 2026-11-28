import { AdminWorkspace } from '@/components/admin/AdminWorkspace';
import { requireAdmin } from '@/lib/admin-server';

export default async function AdminSection() {
  await requireAdmin('/admin/dashboard');
  return <AdminWorkspace section="dashboard" />;
}
