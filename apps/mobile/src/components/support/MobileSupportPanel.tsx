import { useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { Text, TextInput } from '../ui/UserTypography';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { SupportConversation, SupportDirectory, SupportKind } from '@circle/types';
import { mobileApiRequest } from '../../services/api';
import { useAuthStore } from '../../stores/auth.store';
import { useLanguageStore } from '../../stores/language.store';
import { useThemeStore } from '../../stores/theme.store';

export function MobileSupportPanel({ initialCaseId = '' }: { initialCaseId?: string }) {
  const { t, locale } = useLanguageStore();
  const labels = t.support;
  const colors = useThemeStore((state) => state.colors);
  const userId = useAuthStore((state) => state.user?.id);
  const client = useQueryClient();
  const key = ['support', userId];
  const [page, setPage] = useState(1);
  const [historyPage, setHistoryPage] = useState(1);
  const [id, setId] = useState(initialCaseId);
  const [draft, setDraft] = useState(false);
  const [kind, setKind] = useState<SupportKind>('HELP');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const list = useQuery({
    queryKey: [...key, page], enabled: Boolean(userId),
    queryFn: async () => (await mobileApiRequest<SupportDirectory>(`/support?page=${page}`)).data,
  });
  const detail = useQuery({
    queryKey: [...key, id, historyPage], enabled: Boolean(userId && id),
    queryFn: async () => (await mobileApiRequest<SupportConversation>(`/support/${encodeURIComponent(id)}?page=${historyPage}`)).data,
  });
  const action = useMutation({
    mutationFn: async () => (await mobileApiRequest<{ id?: string }>(id ? `/support/${encodeURIComponent(id)}/replies` : '/support', {
      method: 'POST',
      body: JSON.stringify(id ? { body } : { kind, subject, body }),
    })).data,
    onSuccess: async (result) => {
      if (result.id) { setId(result.id); setDraft(false); }
      setBody('');
      setSubject('');
      setHistoryPage(1);
      await client.invalidateQueries({ queryKey: key });
    },
  });
  const text = { color: colors.text };
  const field = { minHeight: 48, borderWidth: 1, borderColor: colors.hairline, borderRadius: 12, padding: 12, color: colors.text, backgroundColor: colors.canvas };
  function button(label: string, onPress: () => void, disabled = false, selected?: boolean) {
    return <Pressable key={label} accessibilityRole="button" accessibilityState={{ disabled, selected }} onPress={onPress} disabled={disabled} style={{
      minHeight: 48, borderRadius: 10, justifyContent: 'center', paddingHorizontal: 12,
      backgroundColor: selected ? colors.wash : colors.surface, opacity: disabled ? 0.55 : 1,
    }}><Text style={text}>{label}</Text></Pressable>;
  }
  const group = { flexDirection: 'row', flexWrap: 'wrap', gap: 8 } as const;

  return (
    <View style={{ gap: 14, padding: 16, borderRadius: 16, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.hairline }}>
      {draft ? <>
        <View style={group}>{(['HELP', 'FEEDBACK'] as const).map((option) => button(labels[option], () => setKind(option), false, kind === option))}</View>
        <Text style={text}>{labels.subject}</Text>
        <TextInput accessibilityLabel={labels.subject} style={field} maxLength={120} value={subject} onChangeText={setSubject} />
      </> : id ? <>
        {button(t.common.back, () => { setId(''); setBody(''); setHistoryPage(1); action.reset(); })}
        {detail.isError ? button(labels.error, () => { void detail.refetch(); }) : detail.data ? <>
          <Text style={{ ...text, fontWeight: '600' }}>{detail.data.subject}</Text>
          <Text style={text}>{labels[detail.data.status]}</Text>
          <View style={group}>
            {detail.data.hasOlder && button(labels.older, () => setHistoryPage(historyPage + 1))}
            {historyPage > 1 && button(t.admin.previous, () => setHistoryPage(historyPage - 1))}
          </View>
          {detail.data.messages.map((message) => <View key={message.id} style={{ gap: 4, borderBottomWidth: 1, borderBottomColor: colors.hairline, paddingVertical: 8 }}>
            <Text style={{ color: colors.subtle }}>{message.staff ? labels.staff : labels.member} · {new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short' }).format(new Date(message.createdAt))}</Text>
            <Text style={text}>{message.body}</Text>
          </View>)}
        </> : <ActivityIndicator color={colors.primary} accessibilityLabel={t.common.loading} />}
      </> : <>
        {button(labels.newCase, () => { setDraft(true); action.reset(); })}
        {list.isError ? button(labels.error, () => { void list.refetch(); }) : list.data ? <>
          {!list.data.items.length && <Text style={text}>{labels.empty}</Text>}
          {list.data.items.map((item) => <Pressable key={item.id} accessibilityRole="button" onPress={() => { setId(item.id); setHistoryPage(1); action.reset(); }} style={{ minHeight: 48, justifyContent: 'center', borderBottomWidth: 1, borderBottomColor: colors.hairline, paddingVertical: 8 }}>
            <Text style={{ ...text, fontWeight: '600' }}>{item.subject}</Text>
            <Text style={{ color: colors.subtle }}>{labels[item.kind]} · {labels[item.status]}</Text>
          </Pressable>)}
          {(page > 1 || list.data.hasNext) && <View style={group}>
            {button(t.admin.previous, () => setPage(page - 1), page === 1)}
            {button(t.admin.next, () => setPage(page + 1), !list.data.hasNext)}
          </View>}
        </> : <ActivityIndicator color={colors.primary} accessibilityLabel={t.common.loading} />}
      </>}
      {(draft || (detail.data && detail.data.status !== 'RESOLVED')) && <>
        <Text style={text}>{draft ? labels.body : labels.reply}</Text>
        <TextInput accessibilityLabel={draft ? labels.body : labels.reply} multiline maxLength={3000} value={body} onChangeText={setBody} style={{ ...field, minHeight: 90, textAlignVertical: 'top' }} />
        <View style={group}>
          {draft && button(t.common.cancel, () => { setDraft(false); setBody(''); action.reset(); }, action.isPending)}
          {button(labels.send, () => action.mutate(), action.isPending || !body.trim() || (draft && !subject.trim()))}
        </View>
      </>}
      {action.isError && <Text accessibilityRole="alert" style={{ color: colors.danger }}>{labels.error}</Text>}
    </View>
  );
}
