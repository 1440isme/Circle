import { AdminWorkspace } from '@/components/admin/AdminWorkspace';
import { requireAdmin } from '@/lib/admin-server';

export default async function AdminSection() {
  await requireAdmin('/admin/circles');
  return <AdminWorkspace section="circles" />;
}
