import { ChevronRight, LifeBuoy, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, Pressable, TouchableOpacity, View } from 'react-native';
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

  const field = { minHeight: 44, borderWidth: 1, borderColor: colors.hairline, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, color: colors.text, backgroundColor: colors.canvas, fontSize: 13 };
  function pillBtn(label: string, onPress: () => void, disabled = false, variant: 'primary' | 'secondary' = 'secondary', selected = false) {
    const isPrimary = variant === 'primary';
    return (
      <TouchableOpacity
        key={label}
        activeOpacity={0.75}
        accessibilityRole="button"
        accessibilityState={{ disabled, selected }}
        onPress={onPress}
        disabled={disabled}
        style={{
          height: 34,
          borderRadius: 999,
          justifyContent: 'center',
          alignItems: 'center',
          paddingHorizontal: 14,
          borderWidth: isPrimary ? 0 : 1,
          borderColor: selected ? colors.primary : colors.hairline,
          backgroundColor: isPrimary ? colors.primary : selected ? `${colors.primary}18` : colors.canvas,
          opacity: disabled ? 0.5 : 1,
        }}
      >
        <Text style={{ color: isPrimary ? colors.onPrimary : colors.text, fontSize: 12, fontWeight: '600' }}>{label}</Text>
      </TouchableOpacity>
    );
  }

  return (
    <View style={{ borderRadius: 16, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.hairline, overflow: 'hidden' }}>
      {/* Card Header */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.hairline }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
          <LifeBuoy size={16} color={colors.sage} />
          <Text style={{ color: colors.text, fontSize: 14, fontWeight: '600' }} numberOfLines={1}>{labels.title}</Text>
        </View>
        {!draft && !id && (
          <TouchableOpacity
            activeOpacity={0.8}
            accessibilityRole="button"
            onPress={() => { setDraft(true); action.reset(); }}
            style={{ height: 32, borderRadius: 999, paddingHorizontal: 12, backgroundColor: colors.primary, flexDirection: 'row', alignItems: 'center', gap: 4 }}
          >
            <Plus size={13} color={colors.onPrimary} />
            <Text style={{ color: colors.onPrimary, fontSize: 12, fontWeight: '600' }}>{labels.newCase}</Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={{ padding: 14, gap: 12 }}>
        {draft ? (
          <>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {(['HELP', 'FEEDBACK'] as const).map((option) => pillBtn(labels[option], () => setKind(option), false, 'secondary', kind === option))}
            </View>
            <Text style={{ color: colors.text, fontSize: 12, fontWeight: '600' }}>{labels.subject}</Text>
            <TextInput accessibilityLabel={labels.subject} style={field} maxLength={120} value={subject} onChangeText={setSubject} placeholder={labels.subject} placeholderTextColor={colors.subtle} />
          </>
        ) : id ? (
          <>
            <View style={{ flexDirection: 'row' }}>
              {pillBtn(t.common.back, () => { setId(''); setBody(''); setHistoryPage(1); action.reset(); })}
            </View>
            {detail.isError ? pillBtn(labels.error, () => { void detail.refetch(); }) : detail.data ? (
              <>
                <View style={{ gap: 2 }}>
                  <Text style={{ color: colors.text, fontSize: 14, fontWeight: '600' }}>{detail.data.subject}</Text>
                  <Text style={{ color: colors.subtle, fontSize: 12 }}>{labels[detail.data.kind]} · {labels[detail.data.status]}</Text>
                </View>
                {(detail.data.hasOlder || historyPage > 1) && (
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    {detail.data.hasOlder && pillBtn(labels.older, () => setHistoryPage(historyPage + 1))}
                    {historyPage > 1 && pillBtn(t.admin.previous, () => setHistoryPage(historyPage - 1))}
                  </View>
                )}
                <View style={{ borderRadius: 12, borderWidth: 1, borderColor: colors.hairline, backgroundColor: colors.canvas, paddingHorizontal: 12 }}>
                  {detail.data.messages.map((message, idx) => (
                    <View key={message.id} style={{ gap: 4, borderTopWidth: idx === 0 ? 0 : 1, borderTopColor: colors.hairline, paddingVertical: 10 }}>
                      <Text style={{ color: colors.subtle, fontSize: 11, fontWeight: '600' }}>
                        {message.staff ? labels.staff : labels.member} · {new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short' }).format(new Date(message.createdAt))}
                      </Text>
                      <Text style={{ color: colors.text, fontSize: 13 }}>{message.body}</Text>
                    </View>
                  ))}
                </View>
              </>
            ) : <ActivityIndicator color={colors.primary} accessibilityLabel={t.common.loading} />}
          </>
        ) : (
          <>
            {list.isError ? pillBtn(labels.error, () => { void list.refetch(); }) : list.data ? (
              <>
                {!list.data.items.length ? (
                  <Text style={{ color: colors.subtle, fontSize: 13, textAlign: 'center', paddingVertical: 8 }}>{labels.empty}</Text>
                ) : (
                  <View style={{ gap: 8 }}>
                    {list.data.items.map((item) => (
                      <TouchableOpacity
                        key={item.id}
                        activeOpacity={0.75}
                        accessibilityRole="button"
                        onPress={() => { setId(item.id); setHistoryPage(1); action.reset(); }}
                        style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, borderRadius: 12, borderWidth: 1, borderColor: colors.hairline, backgroundColor: colors.canvas, paddingHorizontal: 12, paddingVertical: 10 }}
                      >
                        <View style={{ flex: 1 }}>
                          <Text style={{ color: colors.text, fontSize: 13, fontWeight: '600' }} numberOfLines={1}>{item.subject}</Text>
                          <Text style={{ color: colors.subtle, fontSize: 11, marginTop: 2 }}>
                            {labels[item.kind]} · {labels[item.status]}
                          </Text>
                        </View>
                        <ChevronRight size={15} color={colors.subtle} />
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
                {(page > 1 || list.data.hasNext) && (
                  <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
                    {page > 1 && pillBtn(t.admin.previous, () => setPage(page - 1))}
                    {list.data.hasNext && pillBtn(t.admin.next, () => setPage(page + 1))}
                  </View>
                )}
              </>
            ) : <ActivityIndicator color={colors.primary} accessibilityLabel={t.common.loading} />}
          </>
        )}

        {(draft || (detail.data && detail.data.status !== 'RESOLVED')) && (
          <>
            <Text style={{ color: colors.text, fontSize: 12, fontWeight: '600' }}>{draft ? labels.body : labels.reply}</Text>
            <TextInput accessibilityLabel={draft ? labels.body : labels.reply} multiline maxLength={3000} value={body} onChangeText={setBody} style={{ ...field, minHeight: 84, textAlignVertical: 'top' }} placeholder={draft ? labels.body : labels.reply} placeholderTextColor={colors.subtle} />
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
              {draft && pillBtn(t.common.cancel, () => { setDraft(false); setBody(''); action.reset(); }, action.isPending)}
              {pillBtn(labels.send, () => action.mutate(), action.isPending || !body.trim() || (draft && !subject.trim()), 'primary')}
            </View>
          </>
        )}
        {action.isError && <Text accessibilityRole="alert" style={{ color: colors.danger, fontSize: 12 }}>{labels.error}</Text>}
      </View>
    </View>
  );
}
