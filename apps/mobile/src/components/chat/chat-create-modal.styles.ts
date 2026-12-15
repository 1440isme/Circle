import { StyleSheet } from 'react-native';

export const chatCreateModalBaseStyleDefs = {
  modalOverlay: { flex: 1, justifyContent: 'flex-end' as const, backgroundColor: 'rgba(0,0,0,0.5)' },
  backdropTouch: { flex: 1 },
  modalSheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, borderTopWidth: 1, maxHeight: '85%' as const, overflow: 'hidden' as const },
  headerRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerLeft: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 8 },
  headerTitle: { fontSize: 15, fontWeight: '700' as const },
  closeBtn: { width: 32, height: 32, borderRadius: 16, alignItems: 'center' as const, justifyContent: 'center' as const },
  errorBanner: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 8,
    marginHorizontal: 16,
    marginTop: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  errorBannerText: { fontSize: 12, fontWeight: '600' as const, flex: 1 },
  formScroll: { paddingHorizontal: 16, paddingTop: 12 },
  formScrollContent: { paddingBottom: 12 },
  fieldGroup: { marginBottom: 14 },
  fieldLabel: { fontSize: 12, fontWeight: '700' as const, marginBottom: 6 },
};
