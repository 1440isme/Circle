import React, { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../ui/UserTypography';
import { Avatar } from '../ui/Avatar';
import { isSpecialSystemMessage } from '@circle/shared';

export type MobileChatListItem =
  | {
      type: 'date';
      id: string;
      date: string;
    }
  | {
      type: 'message';
      id: string;
      messageId: string;
      msg: any;
      isSenderMe: boolean;
      isFirst: boolean;
      isLast: boolean;
      isSingle: boolean;
      isActivityCluster: boolean;
      senderName: string;
      senderAvatarUrl?: string | null;
      isLatestSentByMe: boolean;
      isLatestMessage: boolean;
      showBottomReaders: boolean;
      readers?: any[];
      replyTarget?: any;
    };

export interface MobileMessageRowProps {
  item: MobileChatListItem;
  circleId: string;
  isHighlighted: boolean;
  showTimestamp: boolean;
  colors: any;
  t: any;
  locale: string;
  circleTheme?: string | null;
  BubbleComponent: React.ComponentType<any>;
  onToggleTimestamp: (msgId: string) => void;
  onOpenActionMenu: (msg: any, pageY: number | undefined, isSenderMe: boolean) => void;
  onSwipeReply: (msg: any) => void;
  onOpenReactions: (msg: any) => void;
  onOpenPinnedModal: () => void;
  onRetry: (msg: any) => void;
  onPreviewImage: (url: string, fileName?: string) => void;
  onJumpToMessage: (messageId: string) => void;
  onStartCall: (type: 'audio' | 'video') => void;
  onViewOnCalendar: () => void;
  onOpenPlanningSheet: () => void;
  onNotice: (message: string, variant?: 'info' | 'error') => void;
}

function areMobileMessageRowPropsEqual(
  prev: MobileMessageRowProps,
  next: MobileMessageRowProps,
): boolean {
  if (
    prev.circleId !== next.circleId ||
    prev.isHighlighted !== next.isHighlighted ||
    prev.showTimestamp !== next.showTimestamp ||
    prev.colors !== next.colors ||
    prev.t !== next.t ||
    prev.locale !== next.locale ||
    prev.circleTheme !== next.circleTheme ||
    prev.BubbleComponent !== next.BubbleComponent ||
    prev.onToggleTimestamp !== next.onToggleTimestamp ||
    prev.onOpenActionMenu !== next.onOpenActionMenu ||
    prev.onSwipeReply !== next.onSwipeReply ||
    prev.onOpenReactions !== next.onOpenReactions ||
    prev.onOpenPinnedModal !== next.onOpenPinnedModal ||
    prev.onRetry !== next.onRetry ||
    prev.onPreviewImage !== next.onPreviewImage ||
    prev.onJumpToMessage !== next.onJumpToMessage ||
    prev.onStartCall !== next.onStartCall ||
    prev.onViewOnCalendar !== next.onViewOnCalendar ||
    prev.onOpenPlanningSheet !== next.onOpenPlanningSheet ||
    prev.onNotice !== next.onNotice
  ) {
    return false;
  }

  if (prev.item === next.item) return true;
  if (prev.item.type !== next.item.type) return false;
  if (prev.item.type === 'date' && next.item.type === 'date') {
    return prev.item.id === next.item.id && prev.item.date === next.item.date;
  }
  if (prev.item.type === 'message' && next.item.type === 'message') {
    return (
      prev.item.id === next.item.id &&
      prev.item.msg === next.item.msg &&
      prev.item.isSenderMe === next.item.isSenderMe &&
      prev.item.isFirst === next.item.isFirst &&
      prev.item.isLast === next.item.isLast &&
      prev.item.isSingle === next.item.isSingle &&
      prev.item.isActivityCluster === next.item.isActivityCluster &&
      prev.item.senderName === next.item.senderName &&
      prev.item.senderAvatarUrl === next.item.senderAvatarUrl &&
      prev.item.isLatestSentByMe === next.item.isLatestSentByMe &&
      prev.item.isLatestMessage === next.item.isLatestMessage &&
      prev.item.showBottomReaders === next.item.showBottomReaders &&
      prev.item.readers === next.item.readers &&
      prev.item.replyTarget === next.item.replyTarget
    );
  }
  return false;
}

export const MobileMessageRow: React.FC<MobileMessageRowProps> = React.memo(({
  item,
  circleId,
  isHighlighted,
  showTimestamp,
  colors,
  t,
  locale,
  circleTheme,
  BubbleComponent,
  onToggleTimestamp,
  onOpenActionMenu,
  onSwipeReply,
  onOpenReactions,
  onOpenPinnedModal,
  onRetry,
  onPreviewImage,
  onJumpToMessage,
  onStartCall,
  onViewOnCalendar,
  onOpenPlanningSheet,
  onNotice,
}) => {
  const handleToggleTs = useCallback(() => {
    if (item.type === 'message') {
      onToggleTimestamp(item.msg.id);
    }
  }, [item, onToggleTimestamp]);

  const handleLongPress = useCallback(
    (pageY?: number) => {
      if (item.type !== 'message') return;
      if (isSpecialSystemMessage(item.msg)) return;
      onOpenActionMenu(item.msg, pageY, item.isSenderMe);
    },
    [item, onOpenActionMenu],
  );

  const handleReply = useCallback(() => {
    if (item.type !== 'message') return;
    if (isSpecialSystemMessage(item.msg)) return;
    onSwipeReply(item.msg);
  }, [item, onSwipeReply]);

  if (item.type === 'date') {
    return (
      <View style={styles.dateSeparatorRow}>
        <View style={[styles.dateSeparatorLine, { backgroundColor: colors.hairline }]} />
        <View
          style={[
            styles.dateSeparatorPill,
            { backgroundColor: colors.surface, borderColor: colors.hairline },
          ]}
        >
          <Text style={[styles.dateSeparatorText, { color: colors.subtle }]}>
            {item.date}
          </Text>
        </View>
      </View>
    );
  }

  const {
    msg,
    isSenderMe,
    isFirst,
    isLast,
    isSingle,
    isActivityCluster,
    senderName,
    senderAvatarUrl,
    isLatestSentByMe,
    isLatestMessage,
    showBottomReaders,
    readers,
    replyTarget,
  } = item;

  const hasReactions = Boolean(
    msg.reactionCounts && Object.keys(msg.reactionCounts).length > 0,
  );

  if (isSenderMe) {
    return (
      <View
        style={
          isActivityCluster
            ? styles.activityClusterWrap
            : [
                styles.clusterContainerMe,
                {
                  marginTop: isFirst ? 4 : 1,
                  marginBottom: isLast ? 4 : 1,
                },
              ]
        }
      >
        <View style={isActivityCluster ? styles.alignCenterFull : styles.alignEndFull}>
          <BubbleComponent
            circleId={circleId}
            msg={msg}
            replyTarget={replyTarget}
            isSenderMe={true}
            isFirst={isFirst}
            isLast={isLast}
            isSingle={isSingle}
            isLatestSentByMe={isLatestSentByMe}
            isLatestMessage={isLatestMessage}
            isHighlighted={isHighlighted}
            showTimestamp={showTimestamp}
            hasReactions={hasReactions}
            colors={colors}
            t={t}
            locale={locale}
            circleTheme={circleTheme}
            onToggleTimestamp={handleToggleTs}
            onLongPress={handleLongPress}
            onSwipeReply={handleReply}
            onOpenReactions={onOpenReactions}
            onOpenPinnedModal={onOpenPinnedModal}
            onRetry={onRetry}
            onPreviewImage={onPreviewImage}
            onJumpToMessage={onJumpToMessage}
            onStartCall={onStartCall}
            onViewOnCalendar={onViewOnCalendar}
            onOpenPlanningSheet={onOpenPlanningSheet}
            onNotice={onNotice}
          />
        </View>
      </View>
    );
  }

  return (
    <View
      style={{
        width: '100%',
        alignItems: isActivityCluster ? 'center' : 'stretch',
        marginTop: isActivityCluster ? 8 : isFirst ? 4 : 1,
        marginBottom: isActivityCluster ? 8 : isLast ? 4 : 1,
      }}
    >
      <View style={isActivityCluster ? styles.fullWidth : styles.clusterContainerOther}>
        {!isActivityCluster && (
          isLast ? (
            <Avatar
              name={senderName}
              src={senderAvatarUrl}
              size={32}
              style={styles.senderAvatar}
            />
          ) : (
            <View style={styles.avatarSpacer} />
          )
        )}

        <View style={isActivityCluster ? styles.fullWidth : styles.clusterMessagesCol}>
          {!isActivityCluster && isFirst && (
            <View style={styles.senderHeaderRow}>
              <Text numberOfLines={1} style={[styles.senderName, { color: colors.text }]}>
                {senderName}
              </Text>
            </View>
          )}

          <View style={isActivityCluster ? styles.alignCenterFull : styles.alignStartFull}>
            <BubbleComponent
              circleId={circleId}
              msg={msg}
              replyTarget={replyTarget}
              isSenderMe={false}
              isFirst={isFirst}
              isLast={isLast}
              isSingle={isSingle}
              isLatestMessage={isLatestMessage}
              isHighlighted={isHighlighted}
              showTimestamp={showTimestamp}
              hasReactions={hasReactions}
              colors={colors}
              t={t}
              locale={locale}
              circleTheme={circleTheme}
              onToggleTimestamp={handleToggleTs}
              onLongPress={handleLongPress}
              onSwipeReply={handleReply}
              onOpenReactions={onOpenReactions}
              onOpenPinnedModal={onOpenPinnedModal}
              onRetry={onRetry}
              onPreviewImage={onPreviewImage}
              onJumpToMessage={onJumpToMessage}
              onStartCall={onStartCall}
              onViewOnCalendar={onViewOnCalendar}
              onOpenPlanningSheet={onOpenPlanningSheet}
              onNotice={onNotice}
            />
          </View>
        </View>
      </View>

      {showBottomReaders && readers && readers.length > 0 && (
        <View style={styles.bottomReadersRow}>
          <View style={styles.readersAvatarStack}>
            {readers.slice(0, 5).map((reader: any, rIdx: number) => (
              <Avatar
                key={reader?.userId ? `${reader.userId}-${rIdx}` : `reader-${rIdx}`}
                name={reader?.displayName || reader?.nickname || t.chat.defaultMemberName}
                src={reader?.avatarUrl}
                size={16}
                style={{
                  borderWidth: 1.5,
                  borderColor: colors.surface,
                  marginLeft: rIdx > 0 ? -5 : 0,
                }}
              />
            ))}
          </View>
        </View>
      )}
    </View>
  );
}, areMobileMessageRowPropsEqual);
MobileMessageRow.displayName = 'MobileMessageRow';

const styles = StyleSheet.create({
  fullWidth: {
    width: '100%',
  },
  alignCenterFull: {
    width: '100%',
    alignItems: 'center',
  },
  alignEndFull: {
    width: '100%',
    alignItems: 'flex-end',
  },
  alignStartFull: {
    width: '100%',
    alignItems: 'flex-start',
  },
  senderAvatar: {
    marginBottom: 2,
  },
  activityClusterWrap: {
    width: '100%',
    alignItems: 'center',
    marginVertical: 8,
  },
  clusterContainerMe: {
    alignItems: 'flex-end',
    alignSelf: 'flex-end',
    maxWidth: '82%',
    width: '82%',
  },
  clusterContainerOther: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    alignSelf: 'flex-start',
    maxWidth: '85%',
    gap: 8,
  },
  avatarSpacer: {
    width: 32,
  },
  clusterMessagesCol: {
    flex: 1,
  },
  senderHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 3,
    marginLeft: 2,
    flexWrap: 'wrap',
  },
  senderName: {
    fontSize: 12,
    fontWeight: '700',
  },
  dateSeparatorRow: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 12,
  },
  dateSeparatorLine: {
    position: 'absolute',
    left: 12,
    right: 12,
    height: 1,
  },
  dateSeparatorPill: {
    paddingHorizontal: 12,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 1,
  },
  dateSeparatorText: {
    fontSize: 11,
    fontWeight: '600',
  },
  bottomReadersRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    marginTop: 2,
    paddingRight: 6,
  },
  readersAvatarStack: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
