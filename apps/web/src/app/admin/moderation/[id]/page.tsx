import { ModerationQueue } from '@/components/moderation/ModerationQueue';
import { requireAdmin } from '@/lib/admin-server';
export default async function Page({params}:{params:{id:string}}){await requireAdmin(`/admin/moderation/${params.id}`);return <ModerationQueue caseId={params.id}/>;}
