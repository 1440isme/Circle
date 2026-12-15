import { StyleSheet } from 'react-native';
import { CircleColors } from '@circle/shared';
import { MOBILE_PALETTE } from '../../constants/theme';

export const appleCalendarModalStyles = {
  appleNavBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: MOBILE_PALETTE.white,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: MOBILE_PALETTE.token_C6C6C8,
  },
  appleNavBtn: {
    paddingVertical: 4,
    paddingHorizontal: 6,
    minWidth: 44,
  },
  appleNavTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: MOBILE_PALETTE.black,
    textAlign: 'center',
  },
  appleCancelText: {
    fontSize: 16,
    color: CircleColors.light.primary,
    fontWeight: '400',
  },
  appleAddText: {
    fontSize: 16,
    fontWeight: '600',
    color: CircleColors.light.primary,
    textAlign: 'right',
  },
  appleScrollView: {
    padding: 16,
    paddingBottom: 36,
  },
  appleGroupCard: {
    backgroundColor: MOBILE_PALETTE.white,
    borderRadius: 12,
    marginBottom: 16,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  appleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    minHeight: 48,
  },
  appleRowLabel: {
    fontSize: 15,
    fontWeight: '500',
    color: MOBILE_PALETTE.black,
  },
  appleRowValue: {
    fontSize: 15,
    color: MOBILE_PALETTE.textIosMuted,
    fontWeight: '400',
  },
  hairlineDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: MOBILE_PALETTE.borderIos,
    marginLeft: 16,
  },
} as const;
