import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { Text } from '../src/components/ui/UserTypography';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MobileMyReports } from '../src/components/moderation/MobileMyReports';
import { MobileSupportPanel } from '../src/components/support/MobileSupportPanel';
import { useLanguageStore } from '../src/stores/language.store';
import { useThemeStore } from '../src/stores/theme.store';

export default function MobileSupport() {
  const router = useRouter();
  const { request } = useLocalSearchParams<{ request?: string }>();
  const caseId = typeof request === 'string' && /^[a-z\d_-]{1,80}$/i.test(request) ? request : undefined;
  const { t } = useLanguageStore();
  const colors = useThemeStore((state) => state.colors);

  return <SafeAreaView style={{ flex: 1, backgroundColor: colors.canvas }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16 }}>
      <Pressable accessibilityLabel={t.common.back} accessibilityRole="button" onPress={() => router.canGoBack() ? router.back() : router.replace('/(tabs)')} style={{ minWidth: 48, minHeight: 48, justifyContent: 'center' }}>
        <ArrowLeft size={22} color={colors.text} />
      </Pressable>
      <Text style={{ color: colors.text, fontWeight: '600' }}>{t.support.title}</Text>
    </View>
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={{ padding: 16, gap: 14 }}>
        <MobileSupportPanel initialCaseId={caseId} />
        <MobileMyReports />
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}
