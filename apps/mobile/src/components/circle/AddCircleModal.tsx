import React from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { X, ChevronRight } from 'lucide-react-native';
import { useThemeStore } from '../../stores/theme.store';
import { useLanguageStore } from '../../stores/language.store';
import { useCircleStore } from '../../stores/circle.store';
import { getGlassTheme } from '../../constants/glass-theme';
import { useEdgeSwipeDismiss } from '../../hooks/use-edge-swipe';

export function AddCircleModal() {
  const { colors, resolvedTheme, uiStyle } = useThemeStore();
  const t = useLanguageStore((s) => s.t);
  const isDark = resolvedTheme === 'dark';
  const glassTheme = getGlassTheme(isDark, uiStyle);

  const visible = useCircleStore((s) => s.addCircleModalVisible);
  const setVisible = useCircleStore((s) => s.setAddCircleModalVisible);
  const setCreateModalVisible = useCircleStore((s) => s.setCreateModalVisible);
  const setJoinModalVisible = useCircleStore((s) => s.setJoinModalVisible);

  const handleClose = () => {
    setVisible(false);
  };

  const edgePan = useEdgeSwipeDismiss({ onDismiss: handleClose });

  const handleSelectCreate = () => {
    setVisible(false);
    setCreateModalVisible(true);
  };

  const handleSelectJoin = () => {
    setVisible(false);
    setJoinModalVisible(true);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleClose}
    >
      <View style={styles.modalOverlay}>
        {uiStyle === 'glass' && (
          <BlurView
            intensity={glassTheme.blur.intensity}
            tint={glassTheme.blur.tint}
            style={StyleSheet.absoluteFill}
          />
        )}

        <View
          {...edgePan.panHandlers}
          style={[
            styles.dialogContainer,
            {
              backgroundColor: glassTheme.colors.glassBgSheet,
              borderColor:
                uiStyle === 'glass' ? glassTheme.colors.glassBorder : colors.hairline,
            },
          ]}
        >
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerTextGroup}>
              <Text style={[styles.title, { color: colors.text }]}>
                {t.circle.addCircleTitle}
              </Text>
              <Text style={[styles.subtitle, { color: colors.subtle }]}>
                {t.circle.addCircleSubtitle}
              </Text>
            </View>
            <TouchableOpacity
              onPress={handleClose}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              style={[styles.closeBtn, { backgroundColor: colors.wash }]}
              accessibilityLabel={t.common.close}
            >
              <X size={18} color={colors.subtle} />
            </TouchableOpacity>
          </View>

          {/* Choice Options (no icons per user requirement) */}
          <View style={styles.optionsList}>
            {/* Option 1: Create Circle */}
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={handleSelectCreate}
              style={[
                styles.optionItem,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.hairline,
                },
              ]}
            >
              <View style={styles.optionContent}>
                <Text style={[styles.optionTitle, { color: colors.text }]}>
                  {t.nav.createCircle}
                </Text>
                <Text style={[styles.optionDesc, { color: colors.subtle }]}>
                  {t.circle.createCircleDesc}
                </Text>
              </View>
              <ChevronRight size={18} color={colors.subtle} />
            </TouchableOpacity>

            {/* Option 2: Join Circle */}
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={handleSelectJoin}
              style={[
                styles.optionItem,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.hairline,
                },
              ]}
            >
              <View style={styles.optionContent}>
                <Text style={[styles.optionTitle, { color: colors.text }]}>
                  {t.home.joinWithCodeBtn}
                </Text>
                <Text style={[styles.optionDesc, { color: colors.subtle }]}>
                  {t.circle.joinCircleDesc}
                </Text>
              </View>
              <ChevronRight size={18} color={colors.subtle} />
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    padding: 20,
  },
  dialogContainer: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 28,
    borderWidth: 1.2,
    padding: 22,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 20,
    gap: 12,
  },
  headerTextGroup: {
    flex: 1,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 12,
    marginTop: 3,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionsList: {
    gap: 12,
  },
  optionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
  },
  optionContent: {
    flex: 1,
    paddingRight: 12,
  },
  optionTitle: {
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 3,
  },
  optionDesc: {
    fontSize: 12,
  },
});
