import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { Text, TextInput } from '../ui/UserTypography';
import { Search, Check, X, UserPlus, History } from 'lucide-react-native';
import { PublicUserEntity } from '@circle/types';
import { useThemeStore } from '../../stores/theme.store';
import { useLanguageStore } from '../../stores/language.store';
import { useAuthStore } from '../../stores/auth.store';
import { getStorageItem, setStorageItem } from '../../services/storage';
import { searchPublicUsersApi } from '../../services/api';

const getRecentSearchesKey = (userId?: string) =>
  userId ? `circle_recent_user_searches_${userId}` : 'circle_recent_user_searches';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export interface CircleMemberPickerProps {
  selectedUsers: PublicUserEntity[];
  onChange: (users: PublicUserEntity[]) => void;
  maxSelectable: number;
  onLimitReached?: () => void;
  excludeUserIds?: string[];
  label?: string;
  isOpen?: boolean;
}

export function CircleMemberPicker({
  selectedUsers,
  onChange,
  maxSelectable,
  onLimitReached,
  excludeUserIds = [],
  label,
  isOpen = true,
}: CircleMemberPickerProps) {
  const { colors } = useThemeStore();
  const user = useAuthStore((s) => s.user);
  const t = useLanguageStore((s) => s.t);

  const [friendSearch, setFriendSearch] = useState('');
  const [searchResults, setSearchResults] = useState<PublicUserEntity[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [recentUsers, setRecentUsers] = useState<PublicUserEntity[]>([]);

  const searchTimerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (isOpen) {
      getStorageItem(getRecentSearchesKey(user?.id)).then((raw) => {
        if (raw) {
          try {
            setRecentUsers(JSON.parse(raw));
          } catch {
            setRecentUsers([]);
          }
        } else {
          setRecentUsers([]);
        }
      });
    } else {
      setFriendSearch('');
      setSearchResults([]);
      setIsSearching(false);
    }
  }, [isOpen, user?.id]);

  useEffect(() => {
    const q = friendSearch.trim();
    if (!q) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    searchTimerRef.current = setTimeout(async () => {
      try {
        const res = await searchPublicUsersApi(q);
        setSearchResults(res || []);
      } catch {
        setSearchResults([]);
      } finally {
        setIsSearching(false);
      }
    }, 250);

    return () => {
      if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    };
  }, [friendSearch]);

  const excludedSet = new Set(excludeUserIds);
  const availableSearchResults = searchResults.filter((u) => !excludedSet.has(u.id));
  const availableRecentUsers = recentUsers.filter((u) => !excludedSet.has(u.id));

  const handleToggleUser = (targetUser: PublicUserEntity) => {
    const exists = selectedUsers.some((u) => u.id === targetUser.id);
    if (exists) {
      onChange(selectedUsers.filter((u) => u.id !== targetUser.id));
      return;
    }
    if (selectedUsers.length >= maxSelectable) {
      onLimitReached?.();
      return;
    }
    getStorageItem(getRecentSearchesKey(user?.id)).then((raw) => {
      let list: PublicUserEntity[] = [];
      if (raw) {
        try {
          list = JSON.parse(raw);
        } catch {}
      }
      const updated = [targetUser, ...list.filter((u) => u.id !== targetUser.id)].slice(0, 8);
      setStorageItem(getRecentSearchesKey(user?.id), JSON.stringify(updated));
      setRecentUsers(updated);
    });
    onChange([...selectedUsers, targetUser]);
  };

  const handleRemoveSelected = (userId: string) => {
    onChange(selectedUsers.filter((u) => u.id !== userId));
  };

  const handleRemoveRecent = (userId: string) => {
    const updated = recentUsers.filter((u) => u.id !== userId);
    setRecentUsers(updated);
    setStorageItem(getRecentSearchesKey(user?.id), JSON.stringify(updated));
  };

  const handleClearAllRecent = () => {
    setRecentUsers([]);
    setStorageItem(getRecentSearchesKey(user?.id), JSON.stringify([]));
  };

  return (
    <View style={styles.formGroup}>
      {label ? (
        <View style={styles.labelRow}>
          <View style={styles.friendSectionHeader}>
            <UserPlus size={16} color={colors.sage} />
            <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
          </View>
          {selectedUsers.length > 0 && (
            <View style={[styles.counterBadge, { backgroundColor: colors.primary }]}>
              <Text style={[styles.counterText, { color: colors.onPrimary }]}>
                {selectedUsers.length}
              </Text>
            </View>
          )}
        </View>
      ) : null}

      {/* Selected Members Chips */}
      {selectedUsers.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.selectedChipsScroll}
        >
          {selectedUsers.map((u) => (
            <View
              key={u.id}
              style={[
                styles.selectedChip,
                { backgroundColor: colors.surface, borderColor: colors.hairline },
              ]}
            >
              <Text style={[styles.selectedChipText, { color: colors.text }]}>
                {u.displayName}
              </Text>
              <TouchableOpacity
                onPress={() => handleRemoveSelected(u.id)}
                hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                accessibilityLabel={t.common.delete}
              >
                <X size={12} color={colors.subtle} />
              </TouchableOpacity>
            </View>
          ))}
        </ScrollView>
      )}

      {/* Member Search Input */}
      <View
        style={[
          styles.searchBar,
          {
            backgroundColor: colors.surface,
            borderColor: colors.hairline,
          },
        ]}
      >
        <Search size={16} color={colors.subtle} />
        <TextInput
          value={friendSearch}
          onChangeText={setFriendSearch}
          placeholder={t.circle.friendsSearchPlaceholder}
          placeholderTextColor={colors.subtle}
          style={[styles.searchInput, { color: colors.text }]}
        />
        {friendSearch.length > 0 && (
          <TouchableOpacity onPress={() => setFriendSearch('')} accessibilityLabel={t.common.close}>
            <X size={16} color={colors.subtle} />
          </TouchableOpacity>
        )}
      </View>

      {/* Member List / Recent Searches */}
      {friendSearch.trim().length > 0 ? (
        isSearching ? (
          <ActivityIndicator style={{ marginVertical: 16 }} color={colors.sage} />
        ) : availableSearchResults.length === 0 ? (
          <View style={[styles.emptyFriendsBox, { backgroundColor: colors.wash }]}>
            <Text style={[styles.emptyFriendsText, { color: colors.subtle }]}>
              {t.circle.noSelectableFriends}
            </Text>
          </View>
        ) : (
          <View style={styles.friendListContainer}>
            {availableSearchResults.map((candidate) => {
              const isSelected = selectedUsers.some((u) => u.id === candidate.id);
              return (
                <TouchableOpacity
                  key={candidate.id}
                  activeOpacity={0.75}
                  onPress={() => handleToggleUser(candidate)}
                  style={[
                    styles.friendItem,
                    {
                      backgroundColor: isSelected ? `${colors.sage}12` : colors.surface,
                      borderColor: isSelected ? colors.sage : colors.hairline,
                    },
                  ]}
                >
                  <View style={styles.friendLeft}>
                    <View style={[styles.avatarPlaceholder, { backgroundColor: colors.wash }]}>
                      <Text style={[styles.avatarText, { color: colors.sage }]}>
                        {getInitials(candidate.displayName)}
                      </Text>
                    </View>
                    <View style={styles.friendInfo}>
                      <Text numberOfLines={1} style={[styles.friendName, { color: colors.text }]}>
                        {candidate.displayName}
                      </Text>
                      <Text numberOfLines={1} style={[styles.friendHandle, { color: colors.sage }]}>
                        @{candidate.handle}
                      </Text>
                    </View>
                  </View>

                  <View
                    style={[
                      styles.checkbox,
                      {
                        borderColor: isSelected ? colors.primary : colors.subtle,
                        backgroundColor: isSelected ? colors.primary : 'transparent',
                      },
                    ]}
                  >
                    {isSelected && <Check size={14} color={colors.onPrimary} />}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )
      ) : availableRecentUsers.length > 0 ? (
        <View style={{ gap: 8 }}>
          <View style={styles.recentHeader}>
            <View style={styles.recentHeaderLeft}>
              <History size={13} color={colors.subtle} />
              <Text style={[styles.recentHeaderText, { color: colors.subtle }]}>
                {t.circle.recentSearches}
              </Text>
            </View>
            <TouchableOpacity onPress={handleClearAllRecent}>
              <Text style={[styles.recentClearText, { color: colors.sage }]}>
                {t.circle.clearRecentSearches}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.friendListContainer}>
            {availableRecentUsers.map((candidate) => {
              const isSelected = selectedUsers.some((u) => u.id === candidate.id);
              return (
                <TouchableOpacity
                  key={candidate.id}
                  activeOpacity={0.75}
                  onPress={() => handleToggleUser(candidate)}
                  style={[
                    styles.friendItem,
                    {
                      backgroundColor: isSelected ? `${colors.sage}12` : colors.surface,
                      borderColor: isSelected ? colors.sage : colors.hairline,
                    },
                  ]}
                >
                  <View style={styles.friendLeft}>
                    <View style={[styles.avatarPlaceholder, { backgroundColor: colors.wash }]}>
                      <Text style={[styles.avatarText, { color: colors.sage }]}>
                        {getInitials(candidate.displayName)}
                      </Text>
                    </View>
                    <View style={styles.friendInfo}>
                      <Text numberOfLines={1} style={[styles.friendName, { color: colors.text }]}>
                        {candidate.displayName}
                      </Text>
                      <Text numberOfLines={1} style={[styles.friendHandle, { color: colors.sage }]}>
                        @{candidate.handle}
                      </Text>
                    </View>
                  </View>

                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <TouchableOpacity
                      onPress={() => handleRemoveRecent(candidate.id)}
                      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                      style={styles.removeRecentBtn}
                      accessibilityLabel={t.common.delete}
                    >
                      <X size={14} color={colors.subtle} />
                    </TouchableOpacity>

                    <View
                      style={[
                        styles.checkbox,
                        {
                          borderColor: isSelected ? colors.primary : colors.subtle,
                          backgroundColor: isSelected ? colors.primary : 'transparent',
                        },
                      ]}
                    >
                      {isSelected && <Check size={14} color={colors.onPrimary} />}
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      ) : (
        <View style={[styles.emptyFriendsBox, { backgroundColor: colors.wash }]}>
          <Search size={18} color={colors.subtle} style={{ opacity: 0.5, marginBottom: 4 }} />
          <Text style={[styles.emptyFriendsText, { color: colors.subtle }]}>
            {t.circle.searchPrompt}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  formGroup: {
    gap: 8,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
  },
  friendSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  counterBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  counterText: {
    fontSize: 11,
    fontWeight: '700',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 42,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    height: '100%',
  },
  emptyFriendsBox: {
    padding: 16,
    borderRadius: 14,
    alignItems: 'center',
  },
  emptyFriendsText: {
    fontSize: 12,
    fontWeight: '500',
  },
  friendListContainer: {
    gap: 8,
  },
  friendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 10,
    borderRadius: 16,
    borderWidth: 1,
  },
  friendLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  avatarPlaceholder: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 13,
    fontWeight: '700',
  },
  friendInfo: {
    flex: 1,
  },
  friendName: {
    fontSize: 13,
    fontWeight: '600',
  },
  friendHandle: {
    fontSize: 11,
    fontWeight: '600',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    marginTop: 1,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 7,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectedChipsScroll: {
    flexDirection: 'row',
    gap: 6,
    paddingVertical: 2,
  },
  selectedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 1,
  },
  selectedChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  recentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    paddingTop: 2,
  },
  recentHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  recentHeaderText: {
    fontSize: 11,
    fontWeight: '600',
  },
  recentClearText: {
    fontSize: 11,
    fontWeight: '600',
  },
  removeRecentBtn: {
    padding: 4,
  },
});
