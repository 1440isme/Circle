import React, { useState, useEffect } from 'react';
import {
  View,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { Text } from './UserTypography';
import { Avatar } from './Avatar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, Smile } from 'lucide-react-native';
import { Emoji } from './Emoji';
import { MobileUtilitySheetModal } from '../common/MobileUtilitySheetModal';
import { useLanguageStore } from '../../stores/language.store';

import { MOBILE_PALETTE } from '../../constants/theme';

import { locales, getUiExt } from '@circle/shared';

export interface MobileSheetFilterTab {
  key: string;
  label: string;
  count: number;
  emoji?: string;
  emptyMessage?: string;
}

export interface MobileSheetMemberItem {
  id: string;
  tabKey: string;
  name: string;
  avatarUrl?: string | null;
  emoji?: string;
  badgeLabel?: string;
  includeInAll?: boolean;
}

export interface MobileReactionListModalProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  headerIcon?: React.ReactElement | null;
  reactions?: any[];
  reactionCounts?: Record<string, number>;
  filterTabs?: MobileSheetFilterTab[];
  customItems?: MobileSheetMemberItem[];
  emptyMessage?: string;
  colors: any;
  t: any;
  isDark?: boolean;
}

export function normalizeMobileReactionItem(r: any, defaultName: string) {
  if (!r) return { emoji: '', name: defaultName, avatarUrl: null, id: '' };
  const emoji = r.emoji || '';
  const memberUser = r.member?.user;
  const profile = memberUser?.profile;
  const name =
    r.name ||
    r.member?.nickname ||
    profile?.displayName ||
    r.user?.displayName ||
    r.user?.profile?.displayName ||
    memberUser?.email?.split('@')[0] ||
    defaultName;
  const avatarUrl =
    r.avatarUrl ||
    profile?.avatarUrl ||
    r.user?.profile?.avatarUrl ||
    r.user?.avatarUrl ||
    null;

  return {
    id: r.id || `${name}-${emoji}`,
    emoji,
    name,
    avatarUrl,
    createdAt: r.createdAt,
  };
}

export const MobileReactionListModal: React.FC<MobileReactionListModalProps> = ({
  visible,
  onClose,
  title,
  subtitle,
  headerIcon,
  reactions = [],
  reactionCounts,
  filterTabs,
  customItems,
  emptyMessage,
  colors,
  t,
  isDark = false,
}) => {
  const insets = useSafeAreaInsets();
  const locale = useLanguageStore((s) => s.locale);
  const [selectedFilterKey, setSelectedFilterKey] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setSelectedFilterKey(null);
  }, [visible]);

  const isCustomMode = Array.isArray(customItems);
  const defaultName = t?.chat?.defaultMemberName || t?.collab?.memberDefault || (getUiExt(locale).member);
  const normalizedList = isCustomMode ? [] : reactions.map((r) => normalizeMobileReactionItem(r, defaultName));

  const computedCounts: Record<string, number> = reactionCounts
    ? { ...reactionCounts }
    : normalizedList.reduce<Record<string, number>>((acc, item) => {
        if (item.emoji) {
          acc[item.emoji] = (acc[item.emoji] || 0) + 1;
        }
        return acc;
      }, {});

  const emojiTabs = Object.keys(computedCounts);
  const allCustomItems = isCustomMode
    ? customItems.filter((item) => item.includeInAll !== false)
    : [];
  const totalCount = isCustomMode
    ? allCustomItems.length
    : Object.values(computedCounts).reduce((acc, count) => acc + count, 0);

  const filteredReactions = selectedFilterKey
    ? normalizedList.filter((r) => r.emoji === selectedFilterKey)
    : normalizedList;

  const filteredCustomItems = isCustomMode
    ? selectedFilterKey
      ? customItems.filter((item) => item.tabKey === selectedFilterKey)
      : allCustomItems
    : [];

  const resolvedTabs: MobileSheetFilterTab[] = isCustomMode
    ? filterTabs ?? []
    : emojiTabs.map((emoji) => ({
        key: emoji,
        label: String(computedCounts[emoji]),
        count: computedCounts[emoji],
        emoji,
      }));

  const headerTitle = title || t?.chat?.reactorsListTitle || t?.moments?.reactionsTitle || (getUiExt(locale).reactions);

  return (
    <MobileUtilitySheetModal
      visible={visible}
      onClose={onClose}
      heightPreset="half"
      hideNavBar
      scrollable={false}
    >
      <View
        style={[
          styles.sheetBody,
          {
            backgroundColor: isDark ? colors.elevated : colors.surface,
          },
        ]}
      >
          {/* Top grabber */}
          <View style={[styles.grabber, { backgroundColor: colors.hairline }]} />

          {/* Header */}
          <View style={[styles.headerRow, { borderBottomColor: colors.hairline }]}>
            <View style={styles.headerTitleWrap}>
              {headerIcon ?? <Smile size={16} color={colors.primary} />}
              <Text style={[styles.headerTitle, { color: colors.text }]} numberOfLines={1}>
                {headerTitle}
              </Text>
              <View style={[styles.badge, { backgroundColor: colors.wash }]}>
                <Text style={[styles.badgeText, { color: colors.primary }]}>
                  {totalCount}
                </Text>
              </View>
            </View>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={onClose}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              style={[styles.closeBtn, { backgroundColor: colors.wash }]}
              accessibilityLabel={t?.common?.close || (getUiExt(locale).close)}
            >
              <X size={16} color={colors.subtle} />
            </TouchableOpacity>
          </View>

          {subtitle ? (
            <Text style={[styles.subtitleText, { color: colors.subtle }]} numberOfLines={2}>
              {subtitle}
            </Text>
          ) : null}

          {/* Filter Tabs */}
          {resolvedTabs.length > 1 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.tabsRow}
              style={{ maxHeight: 46 }}
            >
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => setSelectedFilterKey(null)}
                style={[
                  styles.tabPill,
                  {
                    backgroundColor:
                      selectedFilterKey === null ? colors.primary : colors.wash,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.tabPillText,
                    {
                      color:
                        selectedFilterKey === null
                          ? colors.onPrimary || MOBILE_PALETTE.white
                          : colors.text,
                    },
                  ]}
                >
                  {t?.moments?.viewAll || t?.common?.all || (getUiExt(locale).all)} ({totalCount})
                </Text>
              </TouchableOpacity>
              {resolvedTabs.map((tab) => (
                <TouchableOpacity
                  key={tab.key}
                  activeOpacity={0.75}
                  onPress={() => setSelectedFilterKey(tab.key)}
                  style={[
                    styles.tabPill,
                    {
                      backgroundColor:
                        selectedFilterKey === tab.key ? colors.primary : colors.wash,
                    },
                  ]}
                >
                  {tab.emoji ? <Emoji emoji={tab.emoji} size={14} /> : null}
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.tabPillText,
                      {
                        maxWidth: 160,
                        color:
                          selectedFilterKey === tab.key
                            ? colors.onPrimary || MOBILE_PALETTE.white
                            : colors.text,
                      },
                    ]}
                  >
                    {tab.emoji ? tab.label : `${tab.label} (${tab.count})`}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}

          {/* Member List */}
          <ScrollView
            style={styles.list}
            contentContainerStyle={[
              styles.listContent,
              { paddingBottom: Math.max(insets.bottom + 12, 24) },
            ]}
            showsVerticalScrollIndicator={false}
          >
            {isCustomMode ? (
              filteredCustomItems.length > 0 ? (
                filteredCustomItems.map((item, idx) => (
                  <View
                    key={item.id || `member-${idx}`}
                    style={[
                      styles.reactorRow,
                      {
                        backgroundColor: colors.wash,
                        borderColor: colors.hairline,
                      },
                    ]}
                  >
                    <Avatar name={item.name} src={item.avatarUrl} size={34} />

                    <Text
                      numberOfLines={1}
                      style={[styles.reactorName, { color: colors.text }]}
                    >
                      {item.name}
                    </Text>

                    {item.emoji ? (
                      <View
                        style={[
                          styles.emojiBadge,
                          {
                            backgroundColor: isDark ? colors.elevated : MOBILE_PALETTE.white,
                            borderColor: colors.hairline,
                          },
                        ]}
                      >
                        <Emoji emoji={item.emoji} size={16} />
                      </View>
                    ) : item.badgeLabel ? (
                      <View
                        style={[
                          styles.textBadge,
                          {
                            backgroundColor: isDark ? colors.elevated : MOBILE_PALETTE.white,
                            borderColor: colors.hairline,
                          },
                        ]}
                      >
                        <Text
                          numberOfLines={1}
                          style={[styles.textBadgeLabel, { color: colors.subtle }]}
                        >
                          {item.badgeLabel}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                ))
              ) : (
                <View style={styles.emptyWrap}>
                  {headerIcon ?? <Smile size={32} color={colors.subtle} />}
                  <Text style={[styles.emptyText, { color: colors.subtle }]}>
                    {resolvedTabs.find((tab) => tab.key === selectedFilterKey)?.emptyMessage ||
                      emptyMessage ||
                      t?.chat?.noReactionsYet ||
                      (getUiExt(locale).noReactionsYet)}
                  </Text>
                </View>
              )
            ) : filteredReactions.length > 0 ? (
              filteredReactions.map((r, idx) => {
                const name = r.name;
                const avatar = r.avatarUrl;

                return (
                  <View
                    key={r.id || `reactor-${idx}`}
                    style={[
                      styles.reactorRow,
                      {
                        backgroundColor: colors.wash,
                        borderColor: colors.hairline,
                      },
                    ]}
                  >
                    <Avatar name={name} src={avatar} size={34} />

                    <Text
                      numberOfLines={1}
                      style={[styles.reactorName, { color: colors.text }]}
                    >
                      {name}
                    </Text>

                    <View
                      style={[
                        styles.emojiBadge,
                        {
                          backgroundColor: isDark ? colors.elevated : MOBILE_PALETTE.white,
                          borderColor: colors.hairline,
                        },
                      ]}
                    >
                      <Emoji emoji={r.emoji} size={16} />
                    </View>
                  </View>
                );
              })
            ) : emojiTabs.length > 0 ? (
              <View style={{ gap: 8, paddingVertical: 8 }}>
                {emojiTabs.map((emoji) => (
                  <View
                    key={emoji}
                    style={[
                      styles.reactorRow,
                      {
                        backgroundColor: colors.wash,
                        borderColor: colors.hairline,
                      },
                    ]}
                  >
                    <Emoji emoji={emoji} size={20} />
                    <Text style={[styles.reactorName, { color: colors.text }]}>
                      {computedCounts[emoji]} {t?.chat?.reactionsCountSuffix || (getUiExt(locale).reactions2)}
                    </Text>
                  </View>
                ))}
              </View>
            ) : (
              <View style={styles.emptyWrap}>
                <Smile size={32} color={colors.subtle} />
                <Text style={[styles.emptyText, { color: colors.subtle }]}>
                  {t?.chat?.noReactionsYet || t?.moments?.noReactorsForEmoji || (getUiExt(locale).noReactionsYet)}
                </Text>
              </View>
            )}
          </ScrollView>
      </View>
    </MobileUtilitySheetModal>
  );
};

const styles = StyleSheet.create({
  sheetBody: {
    flex: 1,
  },
  subtitleText: {
    fontSize: 12.5,
    paddingHorizontal: 18,
    paddingTop: 8,
    paddingBottom: 2,
  },
  textBadge: {
    maxWidth: 130,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
  textBadgeLabel: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  grabber: {
    width: 36,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginTop: 8,
    marginBottom: 4,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  tabPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 16,
  },
  tabPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  list: {
    flex: 1,
    paddingHorizontal: 16,
  },
  listContent: {
    paddingVertical: 12,
    gap: 8,
  },
  reactorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderRadius: 16,
    borderWidth: 1,
  },
  reactorName: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
  },
  emojiBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 36,
    gap: 8,
  },
  emptyText: {
    fontSize: 13,
  },
});
