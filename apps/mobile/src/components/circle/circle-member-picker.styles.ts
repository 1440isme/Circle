import { Platform, StyleSheet } from 'react-native';

export const circleMemberPickerStyleDefs = {
  friendSectionHeader: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 6 },
  counterBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  counterText: { fontSize: 11, fontWeight: '700' as const },
  searchBar: { flexDirection: 'row' as const, alignItems: 'center' as const, height: 42, borderRadius: 14, borderWidth: 1, paddingHorizontal: 12, gap: 8 },
  searchInput: { flex: 1, fontSize: 13, height: '100%' as const },
  emptyFriendsBox: { padding: 16, borderRadius: 14, alignItems: 'center' as const },
  emptyFriendsText: { fontSize: 12, fontWeight: '500' as const },
  friendListContainer: { gap: 8 },
  friendItem: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'space-between' as const, padding: 10, borderRadius: 16, borderWidth: 1 },
  friendLeft: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 10, flex: 1 },
  friendInfo: { flex: 1 },
  friendName: { fontSize: 13, fontWeight: '600' as const },
  friendHandle: { fontSize: 11, fontWeight: '600' as const, fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace', marginTop: 1 },
  checkbox: { width: 22, height: 22, borderRadius: 7, borderWidth: 1.5, alignItems: 'center' as const, justifyContent: 'center' as const },
  selectedChipsScroll: { flexDirection: 'row' as const, gap: 6, paddingVertical: 2 },
  selectedChip: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14, borderWidth: 1 },
  selectedChipText: { fontSize: 12, fontWeight: '600' as const },
  recentHeader: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'space-between' as const, paddingHorizontal: 4, paddingTop: 2 },
  recentHeaderLeft: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 6 },
  recentHeaderText: { fontSize: 11, fontWeight: '600' as const },
  recentClearText: { fontSize: 11, fontWeight: '600' as const },
  removeRecentBtn: { padding: 4 },
};

export const circleMemberPickerStyles = StyleSheet.create(circleMemberPickerStyleDefs);
