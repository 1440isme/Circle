import React, { useCallback } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  RefreshControl,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { Text } from '../../src/components/ui/UserTypography';
import {
  Users,
  Plus,
  KeyRound,
  Settings,
  Globe,
  Lock,
  Crown,
  ShieldCheck,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useThemeStore } from '../../src/stores/theme.store';
import { useLanguageStore } from '../../src/stores/language.store';
import { useCircleStore } from '../../src/stores/circle.store';
import { useMyCirclesQuery, CircleListItem } from '../../src/hooks/use-circle-queries';
import { HeaderControls } from '../../src/components/common/HeaderControls';
import { useRouter } from 'expo-router';
import { Avatar } from '../../src/components/ui/Avatar';

const CircleListRow = React.memo(function CircleListRow({
  item,
  isSelected,
  onSelect,
  onManage,
}: {
  item: CircleListItem;
  isSelected: boolean;
  onSelect: (circle: CircleListItem) => void;
  onManage: (circle: CircleListItem, e?: any) => void;
}) {
  const colors = useThemeStore((s) => s.colors);
  const t = useLanguageStore((s) => s.t);
  const isOwner = item.role === 'OWNER';
  const isAdmin = item.role === 'ADMIN';

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={() => onSelect(item)}
      style={[
        styles.circleCard,
        {
          backgroundColor: colors.surface,
          borderColor: isSelected ? colors.primary : colors.hairline,
          borderWidth: isSelected ? 1.8 : 1,
        },
      ]}
    >
      {/* Circle Avatar */}
      <Avatar name={item.name} src={item.avatarUrl} size={50} variant="circle" />

      {/* Info Block */}
      <View style={styles.infoBlock}>
        <View style={styles.titleRow}>
          <Text numberOfLines={1} style={[styles.circleName, { color: colors.text }]}>
            {item.name}
          </Text>
          {isOwner ? (
            <View style={[styles.badge, { backgroundColor: colors.wash }]}>
              <Crown size={11} color={colors.text} />
              <Text style={[styles.badgeText, { color: colors.text }]}>
                {t.circle.memberRoleOwner}
              </Text>
            </View>
          ) : isAdmin ? (
            <View style={[styles.badge, { backgroundColor: colors.wash }]}>
              <ShieldCheck size={11} color={colors.subtle} />
              <Text style={[styles.badgeText, { color: colors.subtle }]}>
                {t.circle.memberRoleAdmin}
              </Text>
            </View>
          ) : null}
        </View>

        {item.nickname ? (
          <Text numberOfLines={1} style={[styles.handleText, { color: colors.subtle }]}>
            {item.nickname}
          </Text>
        ) : null}

        {/* Badges row */}
        <View style={styles.metaRow}>
          <View style={[styles.metaPill, { backgroundColor: colors.wash }]}>
            {item.isPrivate ? (
              <Lock size={12} color={colors.subtle} />
            ) : (
              <Globe size={12} color={colors.subtle} />
            )}
            <Text style={[styles.metaText, { color: colors.subtle }]}>
              {item.isPrivate ? t.circle.privacyPrivate : t.circle.privacyPublic}
            </Text>
          </View>

          <View style={[styles.metaPill, { backgroundColor: colors.wash }]}>
            <Users size={12} color={colors.subtle} />
            <Text style={[styles.metaText, { color: colors.subtle }]}>
              {t.circle.membersCount.replace('{count}', String(item.memberCount))}
            </Text>
          </View>
        </View>
      </View>

      {/* Manage Settings Button */}
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={(e) => onManage(item, e)}
        hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
        style={[styles.manageBtn, { backgroundColor: colors.wash }]}
        accessibilityLabel={t.nav.circleSettings}
      >
        <Settings size={18} color={colors.subtle} />
      </TouchableOpacity>
    </TouchableOpacity>
  );
});

const EMPTY_CIRCLES: CircleListItem[] = [];

export default function CirclesTab() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const colors = useThemeStore((s) => s.colors);
  const t = useLanguageStore((s) => s.t);

  const setCreateModalVisible = useCircleStore((s) => s.setCreateModalVisible);
  const setJoinModalVisible = useCircleStore((s) => s.setJoinModalVisible);
  const setActiveCircle = useCircleStore((s) => s.setActiveCircle);
  const setManageModalVisible = useCircleStore((s) => s.setManageModalVisible);
  const activeCircleId = useCircleStore((s) => s.activeCircleId);

  const {
    data: circles = EMPTY_CIRCLES,
    isLoading,
    isRefetching,
    refetch,
  } = useMyCirclesQuery();

  const handleOpenManage = useCallback(
    (circle: CircleListItem, e?: any) => {
      e?.stopPropagation?.();
      setActiveCircle(circle);
      setManageModalVisible(true, 'menu');
    },
    [setActiveCircle, setManageModalVisible],
  );

  const handleSelectCircle = useCallback(
    (circle: CircleListItem) => {
      setActiveCircle(circle);
      router.push({
        pathname: '/circle/[id]' as any,
        params: { id: circle.id },
      });
    },
    [router, setActiveCircle],
  );

  const renderItem = useCallback(
    ({ item }: { item: CircleListItem }) => (
      <CircleListRow
        item={item}
        isSelected={item.id === activeCircleId}
        onSelect={handleSelectCircle}
        onManage={handleOpenManage}
      />
    ),
    [activeCircleId, handleSelectCircle, handleOpenManage],
  );

  const keyExtractor = useCallback((item: CircleListItem) => item.id, []);

  return (
    <View style={[styles.container, { backgroundColor: colors.canvas }]}>
      {/* Top Floating Glass Header & Floating Toolbar (Floating glass controls with scroll-under content) */}
      <View
        style={[styles.floatingHeaderArea, { paddingTop: insets.top + 8 }]}
        pointerEvents="box-none"
      >
        <View style={styles.headerBar} pointerEvents="box-none">
          <View>
            <Text style={[styles.headerTitle, { color: colors.text }]}>
              {t.nav.yourCircles}
            </Text>
            <Text style={[styles.headerSubtitle, { color: colors.subtle }]}>
              {circles.length > 0
                ? `${circles.length} ${t.home.circleLabel}`
                : t.home.emptyCirclesTitle}
            </Text>
          </View>
          <HeaderControls />
        </View>

        {/* Quick Action Pills Floating Toolbar */}
        <View style={styles.actionPillsRow} pointerEvents="auto">
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => setCreateModalVisible(true)}
            style={[styles.actionPill, { backgroundColor: colors.primary }]}
          >
            <Plus size={16} color={colors.onPrimary} strokeWidth={2.4} />
            <Text style={[styles.actionPillText, { color: colors.onPrimary }]}>
              {t.home.createCircleBtn}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => setJoinModalVisible(true)}
            style={[
              styles.actionPill,
              { backgroundColor: colors.wash, borderColor: colors.hairline, borderWidth: 1 },
            ]}
          >
            <KeyRound size={15} color={colors.text} />
            <Text style={[styles.actionPillText, { color: colors.text }]}>
              {t.home.joinWithCodeBtn}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Content Area */}
      {isLoading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={colors.sage} />
        </View>
      ) : (
        <FlatList
          data={circles}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          extraData={activeCircleId}
          contentContainerStyle={[
            circles.length === 0 ? styles.emptyContent : styles.listContent,
            { paddingTop: insets.top + 124 },
          ]}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          showsVerticalScrollIndicator={false}
          initialNumToRender={10}
          maxToRenderPerBatch={8}
          windowSize={5}
          removeClippedSubviews={Platform.OS !== 'web'}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => {
                void refetch();
              }}
              tintColor={colors.sage}
            />
          }
          ListEmptyComponent={
            <View
              style={[
                styles.emptyBox,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.hairline,
                },
              ]}
            >
              <Users size={36} color={colors.sage} />
              <Text style={[styles.title, { color: colors.text }]}>
                {t.home.emptyCirclesTitle}
              </Text>
              <Text style={[styles.desc, { color: colors.subtle }]}>
                {t.home.emptyCirclesDesc}
              </Text>

              <View style={styles.btnRow}>
                <TouchableOpacity
                  onPress={() => setCreateModalVisible(true)}
                  style={[styles.btn, { backgroundColor: colors.primary }]}
                >
                  <Plus size={16} color={colors.onPrimary} />
                  <Text style={[styles.btnText, { color: colors.onPrimary }]}>
                    {t.home.createCircleBtn}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => setJoinModalVisible(true)}
                  style={[
                    styles.btn,
                    { backgroundColor: colors.wash, borderColor: colors.hairline, borderWidth: 1 },
                  ]}
                >
                  <KeyRound size={15} color={colors.text} />
                  <Text style={[styles.btnText, { color: colors.text }]}>
                    {t.home.joinWithCodeBtn}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  floatingHeaderArea: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 30,
    paddingTop: Platform.OS === 'ios' ? 52 : 36,
  },
  headerBar: {
    paddingHorizontal: 20,
    paddingBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitle: { fontSize: 22, fontWeight: '800', letterSpacing: -0.4 },
  headerSubtitle: { fontSize: 12, fontWeight: '500', marginTop: 2 },
  actionPillsRow: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingBottom: 12,
    gap: 10,
  },
  actionPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 40,
    borderRadius: 20,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  actionPillText: {
    fontSize: 13,
    fontWeight: '700',
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyContent: {
    flexGrow: 1,
    padding: 20,
    paddingTop: Platform.OS === 'ios' ? 148 : 132,
    paddingBottom: 90,
    justifyContent: 'center',
  },
  emptyBox: {
    borderRadius: 28,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  title: { fontSize: 16, fontWeight: '700', marginBottom: 6, textAlign: 'center' },
  desc: { fontSize: 13, textAlign: 'center', lineHeight: 18, marginBottom: 20 },
  btnRow: { width: '100%', gap: 10 },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 44,
    borderRadius: 22,
  },
  btnText: { fontSize: 13, fontWeight: '700' },
  listContent: {
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'ios' ? 148 : 132,
    paddingBottom: 100,
  },
  separator: {
    height: 12,
  },
  circleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 22,
    gap: 14,
  },
  infoBlock: {
    flex: 1,
    gap: 3,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  circleName: {
    fontSize: 15,
    fontWeight: '700',
    flexShrink: 1,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  handleText: {
    fontSize: 12,
    fontWeight: '500',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  metaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  metaText: {
    fontSize: 11,
    fontWeight: '500',
  },
  manageBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
