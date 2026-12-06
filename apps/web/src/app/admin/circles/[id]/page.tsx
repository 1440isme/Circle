import { AdminCircleDetails } from '@/components/admin/AdminWorkspace';
import { requireAdmin } from '@/lib/admin-server';
export default async function Page({params}:{params:{id:string}}){await requireAdmin(`/admin/circles/${params.id}`);return <AdminCircleDetails id={params.id}/>;}
