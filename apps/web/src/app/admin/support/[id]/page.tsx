import { SupportCaseDetail } from '@/components/support/SupportCaseDetail';
import { requireAdmin } from '@/lib/admin-server';
export default async function Page({params}:{params:{id:string}}){await requireAdmin(`/admin/support/${params.id}`);return <SupportCaseDetail id={params.id}/>;}
