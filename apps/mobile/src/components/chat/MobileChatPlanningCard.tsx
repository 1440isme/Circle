import React, { useEffect, useMemo, useState } from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import { Text } from '../ui/UserTypography';
import {
  FileSpreadsheet,
  Wallet,
  CheckSquare,
  Compass,
  LayoutList,
  ChevronRight,
  ChevronDown,
  ChevronUp,
} from 'lucide-react-native';
import { PlanningSheetEntity, PlanningSheetMessagePayload } from '@circle/types';
import {
  computePlanningSheetSummary,
  formatCollabActivityLog,
  formatVnd,
} from '@circle/shared';
import { ColorTheme } from '../../constants/theme';
import { useLanguageStore } from '../../stores/language.store';
import { useAuthStore } from '../../stores/auth.store';
import { getPlanningSheetDetailApi } from '../../services/circle-tools.service';
import { getMobileSocket } from '../../services/socket';
import { MobileChatActivityCard } from './MobileChatActivityCard';

interface MobileChatPlanningCardProps {
  payload: PlanningSheetMessagePayload;
  circleId?: string;
  colors: ColorTheme;
  isDark: boolean;
  onPressSheet?: (sheetId: string) => void;
}

export const MobileChatPlanningCard: React.FC<MobileChatPlanningCardProps> = ({
  payload,
  circleId,
  colors,
  isDark,
  onPressSheet,
}) => {
  const { t, locale } = useLanguageStore();
  const user = useAuthStore((s) => s.user);
  const [sheet, setSheet] = useState<PlanningSheetEntity | null>(null);
  const [isExpandedLogs, setIsExpandedLogs] = useState(false);

  // Live sheet data (issue #148): the card renders the current sheet, not
  // only the snapshot taken when it was shared. The snapshot stays as the
  // fallback while loading or when the sheet no longer exists.
  useEffect(() => {
    if (!circleId || !payload.sheetId) return;
    let isMounted = true;
    let socket: Awaited<ReturnType<typeof getMobileSocket>> = null;

    const fetchSheet = async () => {
      try {
        const found = await getPlanningSheetDetailApi(circleId, payload.sheetId);
        if (isMounted) setSheet(found);
      } catch {
        // Keep rendering the share snapshot when live data is unavailable.
      }
    };
    const onSheetUpdated = (event: { sheetId?: string }) => {
      if (!event.sheetId || event.sheetId === payload.sheetId) void fetchSheet();
    };

    void fetchSheet();
    getMobileSocket().then((connectedSocket) => {
      if (!isMounted || !connectedSocket) return;
      socket = connectedSocket;
      socket.on('circle:sheet-cell-updated', onSheetUpdated);
      socket.on('circle:sheet-structure-updated', onSheetUpdated);
    });

    return () => {
      isMounted = false;
      socket?.off('circle:sheet-cell-updated', onSheetUpdated);
      socket?.off('circle:sheet-structure-updated', onSheetUpdated);
    };
  }, [circleId, payload.sheetId]);

  // The member count only drives the per-person split; until a members
  // fetch exists here, reuse the count implied by the share snapshot.
  const impliedMemberCount =
    payload.totalVnd && payload.splitPerPerson
      ? Math.max(1, Math.round(payload.totalVnd / payload.splitPerPerson))
      : 1;
  const liveSummary = useMemo(
    () => (sheet ? computePlanningSheetSummary(sheet as any, impliedMemberCount) : null),
    [sheet, impliedMemberCount],
  );

  const title = sheet?.title || payload.title;
  const templateType = sheet?.templateType || payload.templateType;
  const totalVnd = liveSummary?.totalVnd ?? payload.totalVnd;
  const splitPerPerson = liveSummary?.splitPerPerson ?? payload.splitPerPerson;
  const completionPercent = liveSummary?.completionPercent ?? payload.completionPercent;
  const completedItems = liveSummary?.completedCheckboxes ?? payload.completedItems;
  const totalItems = liveSummary?.totalCheckboxes ?? payload.totalItems;

  const getTemplateIcon = (type: string) => {
    switch (type) {
      case 'expense':
        return <Wallet size={18} color="#10b981" />;
      case 'packing':
        return <CheckSquare size={18} color="#0284c7" />;
      case 'trip':
        return <Compass size={18} color="#f59e0b" />;
      case 'task':
        return <LayoutList size={18} color="#8b5cf6" />;
      default:
        return <FileSpreadsheet size={18} color={colors.primary} />;
    }
  };

  const getTemplateBadge = (type: string) => {
    switch (type) {
      case 'expense':
        return t.collab.templateExpenseTitle;
      case 'packing':
        return t.collab.templatePackingTitle;
      case 'trip':
        return t.collab.templateTripTitle;
      case 'task':
        return t.collab.templateTaskTitle;
      default:
        return t.collab.planningTitle;
    }
  };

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
      <View style={styles.logList}>
        {(isExpandedLogs ? logs : [logs[logs.length - 1]]).map((log) => (
          <View key={log.id} style={styles.logItem}>
            <View style={[styles.logDot, { backgroundColor: colors.primary }]} />
            <Text style={[styles.logText, { color: colors.subtle }]} numberOfLines={1}>
              {log.text}
            </Text>
          </View>
        ))}
        {logs.length > 1 && (
          <TouchableOpacity
            style={styles.logToggle}
            onPress={() => setIsExpandedLogs(!isExpandedLogs)}
            activeOpacity={0.7}
          >
            <Text style={[styles.logToggleText, { color: colors.primary }]}>
              {isExpandedLogs
                ? (t.common.collapse || 'Thu gọn')
                : (t.common.viewMoreCount?.replace('{count}', String(logs.length - 1)) ||
                  `Xem thêm (${logs.length - 1})`)}
            </Text>
            {isExpandedLogs ? (
              <ChevronUp size={10} color={colors.primary} />
            ) : (
              <ChevronDown size={10} color={colors.primary} />
            )}
          </TouchableOpacity>
        )}
      </View>
    );
  }, [sheet?.activity, t, user?.id, locale, isExpandedLogs, colors]);

  const statusBadge = (
    <View style={[styles.statusBadge, { backgroundColor: `${colors.primary}18` }]}>
      <Text style={[styles.statusBadgeText, { color: colors.primary }]}>
        {getTemplateBadge(templateType)}
      </Text>
    </View>
  );

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={() => onPressSheet && onPressSheet(payload.sheetId)}
      style={styles.pressable}
    >
      <MobileChatActivityCard title={title} status={statusBadge} footer={activityLogs}>
        <View style={styles.header}>
          <View style={[styles.iconBox, { backgroundColor: colors.wash }]}>
            {getTemplateIcon(templateType)}
          </View>
          <View style={styles.openHint}>
            <Text style={[styles.openHintText, { color: colors.subtle }]}>
              {t.hub.openPlanningSheet}
            </Text>
            <ChevronRight size={14} color={colors.subtle} />
          </View>
        </View>

        {/* Progress or Fund display */}
        {totalVnd !== undefined && totalVnd > 0 ? (
          <View style={[styles.fundBox, { backgroundColor: colors.wash }]}>
            <Text style={[styles.totalVnd, { color: '#10b981' }]}>
              {formatVnd(totalVnd)}
            </Text>
            <Text style={[styles.splitVnd, { color: colors.subtle }]}>
              {formatVnd(splitPerPerson || 0)}/{t.collab.perPerson}
            </Text>
          </View>
        ) : completionPercent !== undefined ? (
          <View style={styles.progressContainer}>
            <View style={styles.progressTextRow}>
              <Text style={[styles.progressCount, { color: colors.subtle }]}>
                {completedItems || 0}/{totalItems || 0} {t.collab.completed}
              </Text>
              <Text style={[styles.progressPct, { color: colors.sage }]}>
                {completionPercent}%
              </Text>
            </View>
            <View style={[styles.progressBarBg, { backgroundColor: colors.hairline }]}>
              <View
                style={[
                  styles.progressBarFill,
                  {
                    width: `${completionPercent}%`,
                    backgroundColor: colors.sage,
                  },
                ]}
              />
            </View>
          </View>
        ) : (
          <Text style={[styles.summaryText, { color: colors.subtle }]}>
            {payload.summaryText}
          </Text>
        )}
      </MobileChatActivityCard>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  pressable: {
    width: '100%',
    maxWidth: 360,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  openHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  openHintText: {
    fontSize: 11,
    fontWeight: '600',
  },
  statusBadge: {
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '600',
  },
  fundBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  totalVnd: {
    fontSize: 13,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  splitVnd: {
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  progressContainer: {
    gap: 5,
  },
  progressTextRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  progressCount: {
    fontSize: 11,
  },
  progressPct: {
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  progressBarBg: {
    height: 5,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  summaryText: {
    fontSize: 12,
  },
  logList: {
    alignItems: 'center',
    gap: 4,
  },
  logItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: '100%',
  },
  logDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    opacity: 0.8,
  },
  logText: {
    fontSize: 11,
    fontWeight: '500',
    flexShrink: 1,
  },
  logToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 32,
    paddingHorizontal: 10,
  },
  logToggleText: {
    fontSize: 10,
    fontWeight: '700',
  },
});
