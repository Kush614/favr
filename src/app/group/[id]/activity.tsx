import { router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { personEmoji, personName } from '@/components/favor-card';
import { Empty, ErrorState, Loading, Screen } from '@/components/ui';
import { favrs, timeAgo } from '@/lib/favors';
import { useFavors, useGroupRealtime, useMembers, useRequests, useSettlements } from '@/lib/queries';
import { useSession } from '@/lib/session';
import { colors, radius, type } from '@/lib/theme';

type Item = { key: string; at: string; emoji: string; text: string; href?: string };

export default function Activity() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile } = useSession();
  const me = profile?.id;
  const members = useMembers(id);
  const favors = useFavors(id);
  const settlements = useSettlements(id);
  const requests = useRequests(id);
  useGroupRealtime(id);

  const items = useMemo(() => {
    const m = members.data;
    const n = (uid: string | null) => personName(m, uid ?? '', me);
    const out: Item[] = [];
    for (const x of m ?? []) out.push({ key: `j${x.id}`, at: x.joined_at, emoji: x.avatar_emoji, text: `${n(x.id)} joined the group` });
    for (const f of favors.data ?? [])
      out.push({
        key: `f${f.id}`,
        at: f.created_at,
        emoji: personEmoji(m, f.doer_id),
        text: `${n(f.doer_id)} → ${n(f.receiver_id)}: ${f.description} · ${favrs(f.value_favrs)}${f.status === 'pending' ? ' (pending)' : f.status === 'declined' ? ' (declined)' : ' ✓'}`,
        href: `/group/${id}/favor/${f.id}`,
      });
    for (const s of settlements.data ?? [])
      out.push({
        key: `s${s.id}`,
        at: s.created_at,
        emoji: s.method === 'cash' ? '💸' : s.method === 'agent' ? '✨' : '🤝',
        text: `${n(s.from_id)} paid ${n(s.to_id)} ${favrs(s.amount_favrs)}${s.method === 'cash' ? ' in cash' : ''}`,
      });
    for (const r of requests.data ?? [])
      out.push({ key: `r${r.id}`, at: r.created_at, emoji: '🙋', text: `${n(r.requester_id)} asked: ${r.text}${r.status === 'done' ? ' ✓' : r.status === 'claimed' ? ` (${n(r.claimed_by)} is on it)` : ''}` });
    return out.sort((a, b) => b.at.localeCompare(a.at));
  }, [members.data, favors.data, settlements.data, requests.data, id, me]);

  const err = members.error ?? favors.error ?? settlements.error ?? requests.error;
  if (members.isPending || favors.isPending) return <Loading />;

  return (
    <Screen title="Activity" back>
      {err && <ErrorState message={err.message} onRetry={() => { members.refetch(); favors.refetch(); settlements.refetch(); requests.refetch(); }} />}
      {items.length === 0 && <Empty emoji="🌷" text="Nothing yet." />}
      {items.map((it) => (
        <Pressable
          key={it.key}
          disabled={!it.href}
          onPress={() => it.href && router.push(it.href as never)}
          style={({ pressed }) => [styles.item, pressed && { opacity: 0.8 }]}>
          <Text style={{ fontSize: 26 }}>{it.emoji}</Text>
          <View style={{ flex: 1 }}>
            <Text style={type.body}>{it.text}</Text>
            <Text style={type.small}>{timeAgo(it.at)}</Text>
          </View>
        </Pressable>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  item: { flexDirection: 'row', gap: 12, alignItems: 'center', backgroundColor: colors.card, borderRadius: radius.card, padding: 16 },
});
