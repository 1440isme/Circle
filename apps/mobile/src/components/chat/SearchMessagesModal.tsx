import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Modal,
  View,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Text, TextInput } from '../ui/UserTypography';
import { Avatar } from '../ui/Avatar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, Search, MessageSquare, Clock } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { mobileApiRequest } from '../../services/api';
import { MessageEntity, SearchMessagesResult } from '@circle/types';
import { isSpecialSystemMessage } from '@circle/shared';
import { useLanguageStore } from '../../stores/language.store';

const SEARCH_PAGE_SIZE = 20;

interface PaginatedSearchMessagesResult extends SearchMessagesResult {
  items?: MessageEntity[];
  hasMore?: boolean;
  nextCursor?: string | null;
}

interface SearchMessagesModalProps {
  visible: boolean;
  onClose: () => void;
  channelId: string | null;
  onJumpToMessage: (messageId: string) => void;
  colors: any;
  t: any;
}

function buildSnippet(text: string, query: string): string {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (normalized.length <= 140 || !query.trim()) return normalized;
  const idx = normalized.toLowerCase().indexOf(query.trim().toLowerCase());
  if (idx === -1) return `${normalized.slice(0, 140)}…`;
  const start = Math.max(0, idx - 45);
  const end = Math.min(normalized.length, idx + query.trim().length + 75);
  const prefix = start > 0 ? '…' : '';
  const suffix = end < normalized.length ? '…' : '';
  return `${prefix}${normalized.slice(start, end)}${suffix}`;
}

function formatSearchTimestamp(sentAt: string | undefined, locale: string): string {
  if (!sentAt) return '';
  const date = new Date(sentAt);
  if (Number.isNaN(date.getTime())) return '';
  const intlLocale = locale === 'vi' ? 'vi-VN' : 'en-US';
  const datePart = date.toLocaleDateString(intlLocale, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  const timePart = date.toLocaleTimeString(intlLocale, {
    hour: '2-digit',
    minute: '2-digit',
  });
  return `${datePart} · ${timePart}`;
}

interface SearchResultRowProps {
  msg: MessageEntity;
  query: string;
  locale: string;
  colors: any;
  defaultMemberName: string;
  onPress: (messageId: string) => void;
}

const SearchResultRow = React.memo<SearchResultRowProps>(
  ({ msg, query, locale, colors, defaultMemberName, onPress }) => {
    const senderProfile = (msg.sender as any)?.profile || (msg.sender as any)?.user?.profile;
    const senderName =
      (msg.sender as any)?.nickname ||
      senderProfile?.displayName ||
      (msg.sender as any)?.displayName ||
      defaultMemberName;

    const sentTime = formatSearchTimestamp(msg.sentAt, locale);
    const snippet = buildSnippet(msg.content || '', query);
    const trimmed = query.trim();

    const renderHighlighted = () => {
      if (!trimmed) {
        return (
          <Text style={{ color: colors.text }} numberOfLines={3}>
            {snippet}
          </Text>
        );
      }
      const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(`(${escaped})`, 'gi');
      const parts = snippet.split(regex);
      return (
        <Text style={{ color: colors.text }} numberOfLines={3}>
          {parts.map((part, index) =>
            part.toLowerCase() === trimmed.toLowerCase() ? (
              <Text
                key={index}
                style={{
                  backgroundColor: `${colors.primary}33`,
                  color: colors.text,
                  fontWeight: '700',
                }}
              >
                {part}
              </Text>
            ) : (
              <Text key={index}>{part}</Text>
            ),
          )}
        </Text>
      );
    };

    return (
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={() => onPress(msg.id)}
        style={[
          styles.resultCard,
          { backgroundColor: colors.wash, borderColor: colors.hairline },
        ]}
      >
        <View style={styles.cardHeader}>
          <View style={styles.senderWrap}>
            <Avatar name={senderName} src={senderProfile?.avatarUrl} size={24} />
            <Text style={[styles.senderName, { color: colors.text }]} numberOfLines={1}>
              {senderName}
            </Text>
          </View>
          {Boolean(sentTime) && (
            <View style={styles.timeWrap}>
              <Clock size={10} color={colors.subtle} />
              <Text style={[styles.timeText, { color: colors.subtle }]}>
                {sentTime}
              </Text>
            </View>
          )}
        </View>

        <View style={styles.contentWrap}>{renderHighlighted()}</View>
      </TouchableOpacity>
    );
  },
);
SearchResultRow.displayName = 'SearchResultRow';

export const SearchMessagesModal: React.FC<SearchMessagesModalProps> = ({
  visible,
  onClose,
  channelId,
  onJumpToMessage,
  colors,
  t,
}) => {
  const insets = useSafeAreaInsets();
  const locale = useLanguageStore((s) => s.locale);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<MessageEntity[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [nextCursor, setNextCursor] = useState<string | null>(null);

  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requestSeqRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);
  const resultsLengthRef = useRef(0);
  resultsLengthRef.current = results.length;

  const cancelInFlight = useCallback(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!visible) {
      cancelInFlight();
      requestSeqRef.current += 1;
      setQuery('');
      setResults([]);
      setIsLoading(false);
      setIsLoadingMore(false);
      setHasMore(false);
      setNextCursor(null);
    }
    return () => {
      cancelInFlight();
    };
  }, [visible, cancelInFlight]);

  const executeSearch = useCallback(
    async (trimmedQuery: string, append: boolean, cursorParam?: string | null) => {
      if (!channelId) return;

      if (!append) {
        if (abortControllerRef.current) {
          abortControllerRef.current.abort();
        }
      }

      const controller = new AbortController();
      abortControllerRef.current = controller;
      const seq = ++requestSeqRef.current;

      if (append) {
        setIsLoadingMore(true);
      } else {
        setIsLoading(true);
      }

      try {
        const params = new URLSearchParams({
          q: trimmedQuery,
          limit: String(SEARCH_PAGE_SIZE),
        });
        if (append) {
          if (cursorParam) {
            params.set('cursor', cursorParam);
          } else {
            params.set('offset', String(resultsLengthRef.current));
          }
        }

        const res = await mobileApiRequest<PaginatedSearchMessagesResult>(
          `/channels/${channelId}/messages/search?${params.toString()}`,
          { signal: controller.signal },
        );

        // Latest-wins guard: ignore stale responses
        if (seq !== requestSeqRef.current || controller.signal.aborted) {
          return;
        }

        const data = res.data;
        const rawMessages = (data?.messages || data?.items || []).filter(
          (m: any) => !isSpecialSystemMessage(m),
        );
        const returnedCursor = data?.nextCursor ?? null;

        let nextListLength = rawMessages.length;
        if (append) {
          setResults((prev) => {
            const seen = new Set(prev.map((item) => item.id));
            const uniqueNew = rawMessages.filter((item) => !seen.has(item.id));
            const merged = [...prev, ...uniqueNew];
            nextListLength = merged.length;
            return merged;
          });
        } else {
          setResults(rawMessages);
          nextListLength = rawMessages.length;
        }

        const inferredHasMore =
          typeof data?.hasMore === 'boolean'
            ? data.hasMore
            : Boolean(returnedCursor) ||
              (typeof data?.total === 'number' && nextListLength < data.total && rawMessages.length > 0);

        setHasMore(inferredHasMore);
        setNextCursor(returnedCursor);
      } catch (err: any) {
        if (err?.name === 'AbortError' || seq !== requestSeqRef.current) {
          return;
        }
        console.error('Failed to search messages:', err);
        if (!append) {
          setResults([]);
          setHasMore(false);
          setNextCursor(null);
        }
      } finally {
        if (seq === requestSeqRef.current) {
          setIsLoading(false);
          setIsLoadingMore(false);
        }
      }
    },
    [channelId],
  );

  useEffect(() => {
    if (!visible) return;
    const trimmed = query.trim();

    cancelInFlight();
    if (!channelId || trimmed.length < 1) {
      requestSeqRef.current += 1;
      setResults([]);
      setIsLoading(false);
      setIsLoadingMore(false);
      setHasMore(false);
      setNextCursor(null);
      return;
    }

    setIsLoading(true);
    debounceTimerRef.current = setTimeout(() => {
      void executeSearch(trimmed, false, null);
    }, 280);

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
    };
  }, [visible, channelId, query, cancelInFlight, executeSearch]);

  const handleLoadMore = useCallback(() => {
    const trimmed = query.trim();
    if (!hasMore || isLoading || isLoadingMore || trimmed.length < 1) return;
    void executeSearch(trimmed, true, nextCursor);
  }, [query, hasMore, isLoading, isLoadingMore, executeSearch, nextCursor]);

  const handleSelectResult = useCallback(
    (messageId: string) => {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      onClose();
      onJumpToMessage(messageId);
    },
    [onClose, onJumpToMessage],
  );

  const renderItem = useCallback(
    ({ item }: { item: MessageEntity }) => (
      <SearchResultRow
        msg={item}
        query={query}
        locale={locale}
        colors={colors}
        defaultMemberName={t.chat.defaultMemberName}
        onPress={handleSelectResult}
      />
    ),
    [query, locale, colors, t.chat.defaultMemberName, handleSelectResult],
  );

  const keyExtractor = useCallback((item: MessageEntity) => item.id, []);

  if (!visible) return null;

  const trimmedQuery = query.trim();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.overlay}
      >
        <TouchableOpacity
          style={styles.scrim}
          activeOpacity={1}
          onPress={onClose}
        />

        <View
          style={[
            styles.sheetContainer,
            {
              backgroundColor: colors.surface,
              borderColor: colors.hairline,
              paddingBottom: Math.max(insets.bottom, 20),
            },
          ]}
        >
          <View style={[styles.grabber, { backgroundColor: colors.hairline }]} />

          {/* Header */}
          <View style={[styles.headerRow, { borderBottomColor: colors.hairline }]}>
            <View style={styles.headerTitleWrap}>
              <Search size={16} color={colors.sage} />
              <Text style={[styles.headerTitle, { color: colors.text }]}>
                {t.chat.searchInChannel}
              </Text>
            </View>

            <TouchableOpacity
              activeOpacity={0.7}
              onPress={onClose}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              style={[styles.closeBtn, { backgroundColor: colors.wash }]}
              accessibilityLabel={t.common.close}
            >
              <X size={16} color={colors.subtle} />
            </TouchableOpacity>
          </View>

          {/* Search Input Bar */}
          <View style={[styles.inputContainer, { backgroundColor: colors.wash, borderColor: colors.hairline }]}>
            <Search size={16} color={colors.subtle} />
            <TextInput
              style={[styles.searchInput, { color: colors.text }]}
              value={query}
              onChangeText={setQuery}
              placeholder={t.chat.searchPlaceholder}
              placeholderTextColor={colors.subtle}
              autoFocus
              returnKeyType="search"
            />
            {query.length > 0 && (
              <TouchableOpacity
                onPress={() => setQuery('')}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <X size={14} color={colors.subtle} />
              </TouchableOpacity>
            )}
          </View>

          {/* Results Area */}
          {isLoading ? (
            <View style={styles.stateContainer}>
              <ActivityIndicator size="small" color={colors.sage} />
            </View>
          ) : trimmedQuery.length < 1 ? (
            <View style={styles.stateContainer}>
              <Search size={32} color={colors.subtle} />
              <Text style={[styles.stateTitle, { color: colors.text }]}>
                {t.chat.searchInChannel}
              </Text>
              <Text style={[styles.stateDesc, { color: colors.subtle }]}>
                {t.chat.searchHint}
              </Text>
            </View>
          ) : (
            <FlatList
              data={results}
              keyExtractor={keyExtractor}
              renderItem={renderItem}
              style={styles.scrollView}
              contentContainerStyle={styles.scrollContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              windowSize={7}
              initialNumToRender={12}
              maxToRenderPerBatch={10}
              removeClippedSubviews={Platform.OS === 'android'}
              onEndReached={handleLoadMore}
              onEndReachedThreshold={0.35}
              ListEmptyComponent={
                <View style={styles.stateContainer}>
                  <MessageSquare size={32} color={colors.subtle} />
                  <Text style={[styles.stateTitle, { color: colors.text }]}>
                    {t.chat.noSearchResults}
                  </Text>
                </View>
              }
              ListFooterComponent={
                isLoadingMore ? (
                  <View style={styles.footerLoading}>
                    <ActivityIndicator size="small" color={colors.sage} />
                  </View>
                ) : undefined
              }
            />
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
  },
  scrim: {
    ...StyleSheet.absoluteFill,
  },
  sheetContainer: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    maxHeight: '82%',
    minHeight: '50%',
  },
  grabber: {
    width: 38,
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
    paddingHorizontal: 16,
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
    letterSpacing: -0.2,
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 4,
    paddingHorizontal: 12,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 0,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    gap: 10,
  },
  stateContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 44,
    gap: 8,
  },
  stateTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  stateDesc: {
    fontSize: 12,
    textAlign: 'center',
    paddingHorizontal: 32,
  },
  resultCard: {
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  senderWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  senderName: {
    fontSize: 12,
    fontWeight: '600',
  },
  timeWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  timeText: {
    fontSize: 10,
  },
  contentWrap: {
    marginTop: 2,
  },
  footerLoading: {
    paddingVertical: 14,
    alignItems: 'center',
  },
});
