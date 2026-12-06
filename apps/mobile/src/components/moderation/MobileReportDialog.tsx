import { useState } from 'react';
import { Linking, Pressable, ScrollView, View } from 'react-native';
import { Text, TextInput } from '../ui/UserTypography';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ReportEvidence, ReportPreview, ReportTarget, ModerationReason } from '@circle/types';
import { mobileApiRequest, resolveMobileMediaUrl } from '../../services/api';
import { useAuthStore } from '../../stores/auth.store';
import { useLanguageStore } from '../../stores/language.store';
import { useThemeStore } from '../../stores/theme.store';
import { MobileConfirmModal } from '../ui/MobileConfirmModal';

const reasons: ModerationReason[] = ['HARASSMENT', 'THREAT', 'SPAM', 'PRIVACY', 'OTHER'];

export function MobileReportDialog({ target, onClose, onReported }: { target: ReportTarget; onClose: () => void; onReported?: () => void }) {
  const { t } = useLanguageStore();
  const colors = useThemeStore((state) => state.colors);
  const labels = t.moderation;
  const client = useQueryClient();
  const userId = useAuthStore((state) => state.user?.id);
  const [reason, setReason] = useState<ModerationReason>('HARASSMENT');
  const [note, setNote] = useState('');
  const [context, setContext] = useState<string[]>([]);
  const preview = useQuery({
    queryKey: ['report-preview', userId, target],
    enabled: Boolean(userId),
    queryFn: async () => (await mobileApiRequest<ReportPreview>(`/reports/preview?${new URLSearchParams({ ...target })}`)).data,
    staleTime: 0,
  });
  const action = useMutation({
    mutationFn: () => mobileApiRequest('/reports', { method: 'POST', body: JSON.stringify({ ...target, reason, note, context, fingerprint: preview.data?.fingerprint }) }),
    onError: () => { void preview.refetch(); setContext([]); },
    onSuccess: () => { void client.invalidateQueries({ queryKey: ['my-reports'] }); },
  });

  function evidence(item: ReportEvidence) {
    const url = resolveMobileMediaUrl(item.mediaUrl);
    return <View style={{ gap: 3 }}>
      {Boolean(item.content) && <Text style={{ color: colors.text }}>{item.content}</Text>}
      {/^https?:\/\//i.test(url) ? <Pressable accessibilityRole="link" onPress={() => void Linking.openURL(url).catch(() => {})}>
        <Text style={{ color: colors.text, textDecorationLine: 'underline' }}>{item.fileName || labels.attachment}</Text>
      </Pressable> : <>{!item.content && <Text style={{ color: colors.subtle }}>{labels.attachment}</Text>}</>}
    </View>;
  }

  const close = () => {
    onClose();
    if (action.isSuccess) onReported?.();
  };

  return (
    <MobileConfirmModal visible title={labels.report} variant="primary" onClose={close}
      confirmLabel={action.isSuccess ? t.common.close : labels.send}
      confirmDisabled={!preview.data && !action.isSuccess} isLoading={action.isPending}
      onConfirm={() => { if (action.isSuccess) close(); else action.mutate(); }}>
      <ScrollView style={{ maxHeight: 380 }} contentContainerStyle={{ padding: 12, gap: 8 }} keyboardShouldPersistTaps="handled">
        {action.isSuccess ? <Text accessibilityRole="alert" style={{ color: colors.text }}>{labels.sent}</Text> : preview.isError ? (
          <Pressable accessibilityRole="button" onPress={() => { void preview.refetch(); }}><Text style={{ color: colors.danger }}>{labels.error}</Text></Pressable>
        ) : preview.data ? <>
          <Text style={{ color: colors.text }}>{labels.intro}</Text>
          <View style={{ padding: 8, backgroundColor: colors.wash }}>{evidence(preview.data.snapshot)}</View>
          {preview.data.nearby.length > 0 && <Text style={{ color: colors.text }}>{labels.context}</Text>}
          {preview.data.nearby.map((item) => <View key={item.id} style={{ borderBottomWidth: 1, borderBottomColor: colors.hairline }}>
            <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: context.includes(item.id) }} accessibilityLabel={labels.context} onPress={() => setContext(context.includes(item.id) ? context.filter((id) => id !== item.id) : [...context, item.id])} style={{ minHeight: 44, justifyContent: 'center' }}>
              <Text style={{ color: colors.text }}>{context.includes(item.id) ? '☑' : '☐'} {item.content || item.fileName || labels.attachment}</Text>
            </Pressable>
          </View>)}
          <Text style={{ color: colors.text }}>{labels.reason}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {reasons.map((item) => <Pressable key={item} accessibilityRole="button" accessibilityState={{ selected: reason === item }} onPress={() => setReason(item)} style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, borderWidth: 1, borderColor: reason === item ? colors.primary : colors.hairline, minHeight: 44, justifyContent: 'center', backgroundColor: reason === item ? colors.wash : colors.surface }}>
              <Text style={{ color: colors.text }}>{labels[item]}</Text>
            </Pressable>)}
          </View>
          <TextInput multiline maxLength={1000} accessibilityLabel={labels.note} placeholder={labels.note} placeholderTextColor={colors.subtle} value={note} onChangeText={setNote} style={{ color: colors.text, borderWidth: 1, borderColor: colors.hairline, padding: 12, borderRadius: 12, backgroundColor: colors.canvas, textAlignVertical: 'top', minHeight: 88 }} />
          {action.isError && <Text accessibilityRole="alert" style={{ color: colors.danger }}>{labels.error}</Text>}
        </> : <Text style={{ color: colors.text }}>{t.common.loading}</Text>}
      </ScrollView>
    </MobileConfirmModal>
  );
}
