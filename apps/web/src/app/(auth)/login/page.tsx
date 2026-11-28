import { redirect } from 'next/navigation';
import { getAdminSession } from '@/lib/admin-server';
import LoginScreen from './LoginScreen';

export const dynamic = 'force-dynamic';

export default async function LoginPage() {
  if (await getAdminSession()) redirect('/admin/dashboard');
  return <LoginScreen />;
}
