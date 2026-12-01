import { Flag } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text, TextInput } from '../ui/UserTypography';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ModerationSummary } from '@circle/types';
import { mobileApiRequest } from '../../services/api';
import { useAuthStore } from '../../stores/auth.store';
import { useLanguageStore } from '../../stores/language.store';
import { useThemeStore } from '../../stores/theme.store';

export function MobileMyReports() {
  const { t } = useLanguageStore();
  const colors = useThemeStore((state) => state.colors);
  const userId = useAuthStore((state) => state.user?.id);
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [active, setActive] = useState('');
  const [note, setNote] = useState('');
  const key = ['my-reports', userId];
  const reports = useQuery({
    queryKey: [...key, page], enabled: Boolean(open && userId),
    queryFn: async () => (await mobileApiRequest<{ items: ModerationSummary[]; hasNext: boolean }>(`/reports?page=${page}`)).data,
  });
  const withdraw = useMutation({
    mutationFn: (id: string) => mobileApiRequest(`/reports/${encodeURIComponent(id)}/withdraw`, { method: 'POST' }),
    onSuccess: () => { setPage(1); return client.invalidateQueries({ queryKey: key }); },
  });
  const reply = useMutation({
    mutationFn: () => mobileApiRequest(`/reports/${encodeURIComponent(active)}/supplements`, { method: 'POST', body: JSON.stringify({ note }) }),
    onSuccess: () => { setActive(''); setNote(''); return client.invalidateQueries({ queryKey: key }); },
  });
  function button(title: string, onPress: () => void, disabled = false) {
    return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={{ minHeight: 44, justifyContent: 'center', opacity: disabled ? 0.5 : 1 }}>
      <Text style={{ color: colors.text }}>{title}</Text>
    </Pressable>;
  }
  return <View style={{ gap: 12, padding: 16, borderRadius: 16, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.hairline }}>
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Flag size={16} color={colors.text} />
        <Text style={{ color: colors.text, fontWeight: '600' }}>{t.moderation.yourReports}</Text>
      </View>
      <Text accessible={false} style={{ color: colors.subtle }}>{open ? '−' : '+'}</Text>
    </Pressable>
    {open && (reports.isError ? button(t.moderation.error, () => { void reports.refetch(); }) : reports.data ? <>
      {!reports.data.items.length && <Text style={{ color: colors.subtle }}>{t.moderation.empty}</Text>}
      {reports.data.items.map((item) => <View key={item.id} style={{ borderTopWidth: 1, borderTopColor: colors.hairline, paddingTop: 8 }}>
        <Text style={{ color: colors.text }}>{t.moderation[item.kind]} · {t.moderation[item.status]}</Text>
        {!['RESOLVED', 'DISMISSED'].includes(item.status) &&
          button(t.moderation.withdraw, () => withdraw.mutate(item.id), withdraw.isPending)}
        {item.status === 'NEEDS_EVIDENCE' && (active === item.id ? <>
          <TextInput value={note} onChangeText={setNote} placeholder={t.moderation.note} placeholderTextColor={colors.subtle} accessibilityLabel={t.moderation.note} maxLength={1000} style={{ minHeight: 44, color: colors.text, backgroundColor: colors.canvas, borderWidth: 1, borderColor: colors.hairline, borderRadius: 12, paddingHorizontal: 12, marginTop: 8 }} />
          {button(t.support.send, () => reply.mutate(), reply.isPending || !note.trim())}
        </> : button(t.moderation.note, () => { setActive(item.id); setNote(''); }))}
      </View>)}
      {page > 1 && button(t.admin.previous, () => setPage(page - 1))}
      {reports.data.hasNext && button(t.admin.next, () => setPage(page + 1))}
    </> : <Text style={{ color: colors.subtle }}>{t.common.loading}</Text>)}
    {(reply.isError || withdraw.isError) && <Text accessibilityRole="alert" style={{ color: colors.danger }}>{t.moderation.error}</Text>}
  </View>;
}
