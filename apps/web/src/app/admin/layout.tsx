import type { ReactNode } from 'react';
import { AdminShell } from '@/components/admin/AdminShell';
import { getAdminSession } from '@/lib/admin-server';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const session = await getAdminSession();
  if (!session) return <>{children}</>;
  return <AdminShell email={session.email}>{children}</AdminShell>;
}
