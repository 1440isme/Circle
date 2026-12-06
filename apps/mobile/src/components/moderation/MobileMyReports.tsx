import { ChevronDown, Flag, Send } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, TouchableOpacity, View } from 'react-native';
import { Text, TextInput } from '../ui/UserTypography';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ModerationStatus, ModerationSummary } from '@circle/types';
import { mobileApiRequest } from '../../services/api';
import { useAuthStore } from '../../stores/auth.store';
import { useLanguageStore } from '../../stores/language.store';
import { useThemeStore } from '../../stores/theme.store';

import { MOBILE_PALETTE } from '../../constants/theme';

export function MobileMyReports({
  defaultOpen = false,
  focusedCaseId = null,
}: {
  defaultOpen?: boolean;
  focusedCaseId?: string | null;
}) {
  const { t, locale } = useLanguageStore();
  const colors = useThemeStore((state) => state.colors);
  const userId = useAuthStore((state) => state.user?.id);
  const client = useQueryClient();
  const [open, setOpen] = useState(defaultOpen || Boolean(focusedCaseId));
  const [page, setPage] = useState(1);
  const [active, setActive] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (defaultOpen || focusedCaseId) {
      setOpen(true);
    }
  }, [defaultOpen, focusedCaseId]);

  const key = ['my-reports', userId];
  const reports = useQuery({
    queryKey: [...key, page],
    enabled: Boolean(open && userId),
    queryFn: async () => (await mobileApiRequest<{ items: ModerationSummary[]; hasNext: boolean }>(`/reports?page=${page}`)).data,
  });
  const withdraw = useMutation({
    mutationFn: (id: string) => mobileApiRequest(`/reports/${encodeURIComponent(id)}/withdraw`, { method: 'POST' }),
    onSuccess: () => {
      setPage(1);
      return client.invalidateQueries({ queryKey: key });
    },
  });
  const reply = useMutation({
    mutationFn: () =>
      mobileApiRequest(`/reports/${encodeURIComponent(active)}/supplements`, {
        method: 'POST',
        body: JSON.stringify({ note }),
      }),
    onSuccess: () => {
      setActive('');
      setNote('');
      return client.invalidateQueries({ queryKey: key });
    },
  });

  const dateLocale = locale === 'vi' ? 'vi-VN' : 'en-US';

  const statusColors = (status: ModerationStatus) => {
    if (status === 'NEEDS_EVIDENCE') return { bg: 'rgba(245, 158, 11, 0.14)', text: MOBILE_PALETTE.warningDark };
    if (status === 'RESOLVED') return { bg: 'rgba(16, 185, 129, 0.14)', text: MOBILE_PALETTE.primaryDark };
    return { bg: colors.wash, text: colors.subtle };
  };

  return (
    <View
      style={{
        borderRadius: 16,
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.hairline,
        overflow: 'hidden',
      }}
    >
      <TouchableOpacity
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        style={{
          minHeight: 48,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: 14,
          paddingVertical: 12,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Flag size={16} color={colors.sage} />
          <Text style={{ color: colors.text, fontSize: 14, fontWeight: '600' }}>
            {t.moderation.yourReports}
          </Text>
        </View>
        <ChevronDown
          size={16}
          color={colors.subtle}
          style={open ? { transform: [{ rotate: '180deg' }] } : undefined}
        />
      </TouchableOpacity>

      {open && (
        <View style={{ borderTopWidth: 1, borderTopColor: colors.hairline, padding: 14, gap: 10 }}>
          {reports.isError ? (
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => { void reports.refetch(); }}
              style={{
                minHeight: 40,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: colors.hairline,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text style={{ color: colors.danger, fontSize: 13, fontWeight: '600' }}>{t.moderation.error}</Text>
            </TouchableOpacity>
          ) : reports.data ? (
            <>
              {!reports.data.items.length ? (
                <Text style={{ color: colors.subtle, fontSize: 13, textAlign: 'center', paddingVertical: 10 }}>
                  {t.moderation.empty}
                </Text>
              ) : (
                reports.data.items.map((item) => {
                  const isFocused = focusedCaseId === item.id;
                  const canWithdraw = !['RESOLVED', 'DISMISSED'].includes(item.status);
                  const badge = statusColors(item.status);
                  return (
                    <View
                      key={item.id}
                      style={{
                        borderRadius: 12,
                        borderWidth: 1,
                        borderColor: isFocused ? colors.primary : colors.hairline,
                        backgroundColor: isFocused ? `${colors.primary}12` : colors.canvas,
                        padding: 12,
                        gap: 8,
                      }}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                          <Text style={{ color: colors.text, fontSize: 13, fontWeight: '600' }}>
                            {t.moderation[item.kind]}
                          </Text>
                          <Text style={{ color: colors.subtle, fontSize: 11 }}>
                            {new Date(item.createdAt).toLocaleDateString(dateLocale, { dateStyle: 'short' })}
                          </Text>
                        </View>
                        <View style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, backgroundColor: badge.bg }}>
                          <Text style={{ color: badge.text, fontSize: 11, fontWeight: '600' }}>
                            {t.moderation[item.status]}
                          </Text>
                        </View>
                      </View>

                      {item.status === 'NEEDS_EVIDENCE' && (
                        active === item.id ? (
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                            <TextInput
                              value={note}
                              onChangeText={setNote}
                              placeholder={t.moderation.note}
                              placeholderTextColor={colors.subtle}
                              accessibilityLabel={t.moderation.note}
                              maxLength={1000}
                              style={{
                                flex: 1,
                                minHeight: 38,
                                color: colors.text,
                                backgroundColor: colors.surface,
                                borderWidth: 1,
                                borderColor: colors.hairline,
                                borderRadius: 10,
                                paddingHorizontal: 10,
                                fontSize: 13,
                              }}
                            />
                            <TouchableOpacity
                              accessibilityRole="button"
                              disabled={reply.isPending || !note.trim()}
                              onPress={() => reply.mutate()}
                              style={{
                                height: 38,
                                paddingHorizontal: 14,
                                borderRadius: 999,
                                backgroundColor: colors.primary,
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 5,
                                opacity: reply.isPending || !note.trim() ? 0.5 : 1,
                              }}
                            >
                              <Send size={13} color={colors.onPrimary} />
                              <Text style={{ color: colors.onPrimary, fontSize: 12, fontWeight: '600' }}>
                                {t.support.send}
                              </Text>
                            </TouchableOpacity>
                          </View>
                        ) : (
                          <TouchableOpacity
                            accessibilityRole="button"
                            onPress={() => {
                              setActive(item.id);
                              setNote('');
                            }}
                            style={{
                              alignSelf: 'flex-start',
                              paddingHorizontal: 12,
                              paddingVertical: 6,
                              borderRadius: 999,
                              backgroundColor: colors.primary,
                            }}
                          >
                            <Text style={{ color: colors.onPrimary, fontSize: 12, fontWeight: '600' }}>
                              {t.moderation.note}
                            </Text>
                          </TouchableOpacity>
                        )
                      )}

                      {canWithdraw && (
                        <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
                          <TouchableOpacity
                            accessibilityRole="button"
                            disabled={withdraw.isPending}
                            onPress={() => withdraw.mutate(item.id)}
                            style={{
                              paddingHorizontal: 12,
                              paddingVertical: 5,
                              borderRadius: 999,
                              borderWidth: 1,
                              borderColor: colors.hairline,
                              opacity: withdraw.isPending ? 0.5 : 1,
                            }}
                          >
                            <Text style={{ color: colors.subtle, fontSize: 11, fontWeight: '600' }}>
                              {t.moderation.withdraw}
                            </Text>
                          </TouchableOpacity>
                        </View>
                      )}
                    </View>
                  );
                })
              )}

              {(page > 1 || reports.data.hasNext) && (
                <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
                  {page > 1 && (
                    <TouchableOpacity
                      accessibilityRole="button"
                      onPress={() => setPage(page - 1)}
                      style={{
                        paddingHorizontal: 12,
                        paddingVertical: 6,
                        borderRadius: 999,
                        borderWidth: 1,
                        borderColor: colors.hairline,
                      }}
                    >
                      <Text style={{ color: colors.text, fontSize: 12, fontWeight: '500' }}>{t.admin.previous}</Text>
                    </TouchableOpacity>
                  )}
                  {reports.data.hasNext && (
                    <TouchableOpacity
                      accessibilityRole="button"
                      onPress={() => setPage(page + 1)}
                      style={{
                        paddingHorizontal: 12,
                        paddingVertical: 6,
                        borderRadius: 999,
                        borderWidth: 1,
                        borderColor: colors.hairline,
                      }}
                    >
                      <Text style={{ color: colors.text, fontSize: 12, fontWeight: '500' }}>{t.admin.next}</Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}
            </>
          ) : (
            <View style={{ paddingVertical: 12, alignItems: 'center' }}>
              <ActivityIndicator size="small" color={colors.primary} />
            </View>
          )}

          {(reply.isError || withdraw.isError) && (
            <Text accessibilityRole="alert" style={{ color: colors.danger, fontSize: 12 }}>
              {t.moderation.error}
            </Text>
          )}
        </View>
      )}
    </View>
  );
}
