'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Table2,
  Wallet,
  Luggage,
  Compass,
  CheckSquare,
  ArrowRight,
  TrendingUp,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { useCircleStore } from '../../stores/circle.store';
import { useLanguageStore } from '../../stores/language.store';
import { useAuth } from '../../context/AuthContext';
import { usePlanningSheetDetailQuery } from '../../hooks/use-circle-tools';
import { useCircleMembersQuery } from '../../hooks/use-circle-queries';
import { computePlanningSheetSummary, formatCollabActivityLog, formatVnd } from '@circle/shared';
import { ChatActivityCard } from './ChatActivityCard';

export interface PlanningSheetMessagePayload {
  type: 'PLANNING_SHEET';
  sheetId: string;
  title: string;
  templateType: string;
  summaryText: string;
  completionPercent?: number;
  completedItems?: number;
  totalItems?: number;
}

interface ChatPlanningCardProps {
  sheetData: PlanningSheetMessagePayload;
  circleId?: string;
  isSenderMe?: boolean;
}

export const ChatPlanningCard: React.FC<ChatPlanningCardProps> = ({
  sheetData,
  circleId,
}) => {
  const router = useRouter();
  const { user } = useAuth();
  const activeCircleId = useCircleStore((s) => s.activeCircleId);
  const setActiveCircleView = useCircleStore((s) => s.setActiveCircleView);
  const setActivePlanningSheetId = useCircleStore((s) => s.setActivePlanningSheetId);
  const t = useLanguageStore((s) => s.t);
  const locale = useLanguageStore((s) => s.locale);
  const [isExpandedLogs, setIsExpandedLogs] = useState(false);

  // Live sheet data (issue #148): the card renders the current sheet, not
  // only the snapshot taken when it was shared. The snapshot stays as the
  // fallback while loading or when the sheet no longer exists.
  const effectiveCircleId = circleId || activeCircleId || null;
  const { data: sheet } = usePlanningSheetDetailQuery(
    effectiveCircleId,
    sheetData.sheetId || null,
  );
  const { data: members } = useCircleMembersQuery(effectiveCircleId);

  const payloadTotalVnd = (sheetData as { totalVnd?: number }).totalVnd;
  const payloadSplit = (sheetData as { splitPerPerson?: number }).splitPerPerson;
  const impliedMemberCount =
    payloadTotalVnd && payloadSplit ? Math.max(1, Math.round(payloadTotalVnd / payloadSplit)) : 1;
  const memberCount = members?.length || impliedMemberCount;

  const liveSummary = useMemo(
    () => (sheet ? computePlanningSheetSummary(sheet, memberCount) : null),
    [sheet, memberCount],
  );

  const title = sheet?.title || sheetData.title || t.nav.planningSheet;
  const templateType = sheet?.templateType || sheetData.templateType || 'custom';
  let summaryText = sheetData.summaryText;
  if (liveSummary) {
    if (liveSummary.totalVnd && liveSummary.totalVnd > 0) {
      const totalLabel = templateType === 'trip' ? t.collab.totalExpected : t.collab.totalExpense;
      summaryText = `${totalLabel} ${formatVnd(liveSummary.totalVnd)} · ${formatVnd(liveSummary.splitPerPerson ?? 0)} / ${t.collab.perPerson}`;
    } else if (liveSummary.totalCheckboxes) {
      summaryText = `${liveSummary.completedCheckboxes ?? 0}/${liveSummary.totalCheckboxes} ${t.collab.completed}`;
    } else {
      summaryText = t.collab.planningRowCount.replace('{count}', String(liveSummary.totalRows));
    }
  }
  const percent =
    liveSummary?.completionPercent ??
    (typeof sheetData.completionPercent === 'number' ? sheetData.completionPercent : null);

  // Per-action activity log recorded by the server (issue #148).
  const activityLogs = useMemo(() => {
    if (!sheet?.activity?.length) return undefined;
    const logs = formatCollabActivityLog(sheet.activity, {
      t,
      currentUserId: user?.id,
      locale,
    });
    if (!logs.length) return undefined;
    return (
      <div className="flex flex-col items-center gap-1 text-[11px] font-medium text-circle-slate dark:text-circle-dark-muted">
        {(isExpandedLogs ? logs : [logs[0]]).map((log) => (
          <div key={log.id} className="flex max-w-full items-center justify-center gap-1.5">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-circle-primary opacity-80" />
            <span className="truncate">{log.text}</span>
          </div>
        ))}
        {logs.length > 1 && (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              setIsExpandedLogs(!isExpandedLogs);
            }}
            className="inline-flex min-h-8 items-center gap-1 rounded-full px-2.5 text-[10px] font-bold text-circle-primary transition-colors hover:bg-circle-primary/10 active:scale-95 dark:text-circle-dark-primary"
          >
            <span>
              {isExpandedLogs
                ? t.common.collapse
                : t.common.viewMoreCount.replace('{count}', String(logs.length - 1))}
            </span>
            {isExpandedLogs ? (
              <ChevronUp className="h-2.5 w-2.5" />
            ) : (
              <ChevronDown className="h-2.5 w-2.5" />
            )}
          </button>
        )}
      </div>
    );
  }, [sheet?.activity, t, user?.id, locale, isExpandedLogs]);

  const getTemplateIcon = (tpl: string) => {
    switch (tpl) {
      case 'expense':
        return <Wallet className="h-5 w-5 text-circle-success" />;
      case 'packing':
        return <Luggage className="h-5 w-5 text-circle-warning" />;
      case 'trip':
        return <Compass className="h-5 w-5 text-circle-info" />;
      case 'task':
        return <CheckSquare className="h-5 w-5 text-indigo-500" />;
      default:
        return <Table2 className="h-5 w-5 text-circle-primary" />;
    }
  };

  const getTemplateBadge = (tpl: string) => {
    switch (tpl) {
      case 'expense':
        return t.collab.templateExpenseTitle;
      case 'packing':
        return t.collab.templatePackingTitle;
      case 'trip':
        return t.collab.templateTripTitle;
      case 'task':
        return t.collab.templateTaskTitle;
      default:
        return t.nav.planningSheet;
    }
  };

  const handleOpenSheet = () => {
    if (sheetData.sheetId) {
      setActivePlanningSheetId(sheetData.sheetId);
    }
    setActiveCircleView('planning');
    router.push('/planning');
  };

  return (
    <div role="button" tabIndex={0} onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.currentTarget.click(); } }} onClick={handleOpenSheet} className="w-full max-w-md cursor-pointer">
      <ChatActivityCard
        id={`message-planning-${sheetData.sheetId}`}
        title={title}
        status={
          <span className="inline-flex whitespace-nowrap rounded-full bg-circle-primary/10 px-2 py-1 text-[10px] font-semibold text-circle-primary dark:text-circle-dark-primary">
            {getTemplateBadge(templateType)}
          </span>
        }
        footer={activityLogs}
      >
        <div className="flex flex-col gap-2.5 select-none text-left">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-circle-wash dark:bg-circle-dark-wash">
              {getTemplateIcon(templateType)}
            </div>
            {summaryText && (
              <div className="flex min-w-0 flex-1 items-center justify-between rounded-xl bg-circle-wash px-3 py-2 text-xs text-circle-charcoal dark:bg-circle-dark-wash dark:text-circle-dark-text">
                <div className="flex items-center gap-1.5 truncate">
                  <TrendingUp className="h-3.5 w-3.5 shrink-0 text-circle-slate dark:text-circle-dark-muted" />
                  <span className="truncate font-medium">{summaryText}</span>
                </div>
                {percent !== null && percent > 0 && (
                  <span className="ml-2 shrink-0 text-[11px] font-bold text-circle-primary dark:text-circle-dark-primary">
                    {percent}%
                  </span>
                )}
              </div>
            )}
          </div>

          {percent !== null && (
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-circle-wash dark:bg-circle-dark-wash">
              <div
                className="h-1.5 rounded-full bg-circle-primary transition-all duration-300 dark:bg-circle-dark-primary"
                style={{ width: `${Math.min(100, Math.max(0, percent))}%` }}
              />
            </div>
          )}

          <div className="flex items-center justify-between border-t border-circle-hairline pt-2 text-xs font-semibold text-circle-primary dark:border-circle-dark-hairline dark:text-circle-dark-primary">
            <span>{t.hub.openPlanningSheet}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </div>
        </div>
      </ChatActivityCard>
    </div>
  );
};
