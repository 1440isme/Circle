import React from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Platform,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { Text } from '../../src/components/ui/UserTypography';
import { AlertCircle, Hash, KeyRound, MessageSquare, Plus, ChevronRight } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useThemeStore } from '../../src/stores/theme.store';
import { useLanguageStore } from '../../src/stores/language.store';
import { useCircleStore } from '../../src/stores/circle.store';
import { useMyCirclesQuery, type CircleListItem } from '../../src/hooks/use-circle-queries';
import { HeaderControls } from '../../src/components/common/HeaderControls';
import { Button } from '../../src/components/common/Button';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default function MessagesTab() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useThemeStore();
  const t = useLanguageStore((s) => s.t);

  const {
    data: circles = [],
    isError,
    isLoading,
    isRefetching,
    refetch,
  } = useMyCirclesQuery();
  const setActiveCircle = useCircleStore((s) => s.setActiveCircle);
  const setCreateModalVisible = useCircleStore((s) => s.setCreateModalVisible);
  const setJoinModalVisible = useCircleStore((s) => s.setJoinModalVisible);

  const handleOpenCircle = (circle: CircleListItem) => {
    setActiveCircle(circle);
    router.push({
      pathname: '/circle/[id]' as any,
      params: { id: circle.id },
    });
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.canvas }]}>
      {/* Top Floating Glass Header (Floating glass controls with scroll-under content) */}
      <View
        style={[styles.headerBar, { paddingTop: insets.top + 8 }]}
        pointerEvents="box-none"
      >
        <Text style={[styles.headerTitle, { color: colors.text }]}>
          {t.nav.chatChannels}
        </Text>
        <HeaderControls />
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + 68 },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => void refetch()}
            tintColor={colors.primary}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {isLoading ? (
          <View style={styles.stateContainer}>
            <ActivityIndicator color={colors.primary} />
            <Text style={[styles.stateText, { color: colors.subtle }]}>
              {t.circle.loadingCircles}
            </Text>
          </View>
        ) : isError ? (
          <View style={styles.stateContainer}>
            <AlertCircle size={28} color={colors.danger} />
            <Text style={[styles.stateText, { color: colors.text }]}>
              {t.home.chatListLoadError}
            </Text>
            <Button
              title={t.common.retry}
              onPress={() => void refetch()}
              variant="outline"
            />
          </View>
        ) : circles.length === 0 ? (
          <View
            style={[
              styles.emptyBox,
              {
                backgroundColor: colors.surface,
                borderColor: colors.hairline,
              },
            ]}
          >
            <MessageSquare size={36} color={colors.sage} />
            <Text style={[styles.title, { color: colors.text }]}>
              {t.home.emptyCirclesTitle}
            </Text>
            <Text style={[styles.desc, { color: colors.subtle }]}>
              {t.home.emptyCirclesDesc}
            </Text>
            <View style={styles.emptyActions}>
              <Button
                title={t.home.createCircleBtn}
                onPress={() => setCreateModalVisible(true)}
                icon={<Plus size={16} color={colors.elevated} />}
                style={styles.actionButton}
              />
              <Button
                title={t.home.joinWithCodeBtn}
                onPress={() => setJoinModalVisible(true)}
                variant="outline"
                icon={<KeyRound size={16} color={colors.sage} />}
                style={styles.actionButton}
              />
            </View>
          </View>
        ) : (
          <View style={styles.circlesList}>
            {circles.map((circle) => (
              <TouchableOpacity
                key={circle.id}
                activeOpacity={0.8}
                onPress={() => handleOpenCircle(circle)}
                accessibilityRole="button"
                accessibilityLabel={circle.name}
                style={[
                  styles.circleItemCard,
                  { backgroundColor: colors.surface, borderColor: colors.hairline },
                ]}
              >
                <View style={styles.circleHeaderRow}>
                  <View style={[styles.avatarBox, { backgroundColor: colors.primary }]}>
                    <Text style={[styles.avatarText, { color: colors.onPrimary }]}>
                      {getInitials(circle.name)}
                    </Text>
                  </View>
                  <View style={styles.circleInfo}>
                    <Text numberOfLines={1} style={[styles.circleName, { color: colors.text }]}>
                      {circle.name}
                    </Text>
                    <Text style={[styles.circleHandle, { color: colors.subtle }]}>
                      @{circle.handle} ·{' '}
                      {t.home.circleMembersCount.replace(
                        '{count}',
                        String(circle.memberCount),
                      )}
                    </Text>
                  </View>
                  <ChevronRight size={18} color={colors.subtle} />
                </View>

                {circle.channels.length > 0 && (
                  <View style={[styles.channelsList, { borderTopColor: colors.hairline }]}>
                    {circle.channels.map((channel) => (
                      <View key={channel.id} style={styles.channelRow}>
                        <Hash size={14} color={colors.sage} />
                        <Text style={[styles.channelName, { color: colors.text }]}>
                          {channel.name}
                        </Text>
                        {channel.topic && (
                          <Text
                            numberOfLines={1}
                            style={[styles.channelTopic, { color: colors.subtle }]}
                          >
                            {channel.topic}
                          </Text>
                        )}
                      </View>
                    ))}
                  </View>
                )}
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  headerBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 30,
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'ios' ? 52 : 36,
    paddingBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitle: { fontSize: 22, fontWeight: '800', letterSpacing: -0.4 },
  content: {
    padding: 20,
    paddingTop: Platform.OS === 'ios' ? 104 : 88,
    paddingBottom: 110,
  },
  stateContainer: {
    minHeight: 320,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 14,
  },
  stateText: {
    fontSize: 14,
    textAlign: 'center',
  },
  emptyActions: {
    width: '100%',
    gap: 10,
    marginTop: 4,
  },
  actionButton: {
    width: '100%',
    minHeight: 48,
  },
  emptyBox: {
    borderRadius: 28,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderStyle: 'dashed',
    marginTop: 40,
  },
  title: { fontSize: 16, fontWeight: '700', marginBottom: 6, textAlign: 'center' },
  desc: { fontSize: 13, textAlign: 'center', lineHeight: 18, marginBottom: 16 },
  circlesList: {
    gap: 14,
  },
  circleItemCard: {
    padding: 16,
    borderRadius: 22,
    borderWidth: 1,
    gap: 12,
  },
  circleHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatarBox: {
    width: 44,
    height: 44,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 16,
    fontWeight: '800',
  },
  circleInfo: {
    flex: 1,
    gap: 2,
  },
  circleName: {
    fontSize: 15,
    fontWeight: '700',
  },
  circleHandle: {
    fontSize: 11,
    fontWeight: '500',
  },
  channelsList: {
    paddingTop: 10,
    borderTopWidth: 1,
    gap: 6,
  },
  channelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  channelName: {
    fontSize: 13,
    fontWeight: '600',
  },
  channelTopic: {
    fontSize: 12,
    flex: 1,
  },
});
