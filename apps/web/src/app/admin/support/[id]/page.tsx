import { SupportCaseDetail } from '@/components/support/SupportCaseDetail';
import { requireAdmin } from '@/lib/admin-server';
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireAdmin(`/admin/support/${id}`);
  return <SupportCaseDetail id={id} />;
}
