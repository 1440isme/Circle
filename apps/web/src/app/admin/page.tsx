import { redirect } from 'next/navigation';
import { requireAdmin } from '@/lib/admin-server';

export default async function AdminIndex() {
  await requireAdmin('/admin/dashboard');
  redirect('/admin/dashboard');
}
