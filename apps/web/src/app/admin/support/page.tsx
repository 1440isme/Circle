import { SupportPanel } from '@/components/support/SupportPanel';
import { requireAdmin } from '@/lib/admin-server';

export default async function AdminSupportPage({ searchParams }: { searchParams: { status?: string } }) {
  await requireAdmin('/admin/support');
  return <SupportPanel staff showAllStatuses={searchParams.status === 'all'} />;
}
