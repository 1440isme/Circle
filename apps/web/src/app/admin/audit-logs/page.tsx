import { AdminAuditLogs } from '@/components/admin/AdminAuditLogs';
import { requireAdmin } from '@/lib/admin-server';

export default async function AdminAuditLogsPage() {
  await requireAdmin('/admin/audit-logs');
  return <AdminAuditLogs />;
}
