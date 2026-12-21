import { MyReports } from '@/components/moderation/MyReports';
import { SupportPanel } from '@/components/support/SupportPanel';

export default async function SupportPage({ searchParams: params }: { searchParams: Promise<{ request?: string }> }) {
  const searchParams = await params;
  const request = typeof searchParams.request === 'string' && /^[a-z\d_-]{1,80}$/i.test(searchParams.request) ? searchParams.request : undefined;
  return <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
    <div className="mx-auto max-w-3xl space-y-5">
      <SupportPanel initialCaseId={request} />
      <MyReports />
    </div>
  </div>;
}
