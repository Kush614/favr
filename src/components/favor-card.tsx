import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { favrs, timeAgo } from '@/lib/favors';
import type { MemberProfile } from '@/lib/queries';
import { colors, radius, type } from '@/lib/theme';
import type { Favor } from '@/lib/types';

import { Button } from './ui';

const STATUS_LABEL = { pending: 'Pending', confirmed: 'Confirmed', declined: 'Declined' } as const;

export function personName(members: MemberProfile[] | undefined, id: string, me?: string) {
  if (id === me) return 'You';
  return members?.find((m) => m.id === id)?.display_name ?? 'Someone';
}
export function personEmoji(members: MemberProfile[] | undefined, id: string) {
  return members?.find((m) => m.id === id)?.avatar_emoji ?? '🙂';
}

/** One favor as a row. Shows confirm / decline when it's waiting on me. */
export function FavorRow({
  favor,
  members,
  me,
  onRespond,
  busy,
}: {
  favor: Favor;
  members?: MemberProfile[];
  me?: string;
  onRespond?: (accept: boolean) => void;
  busy?: boolean;
}) {
  const doer = personName(members, favor.doer_id, me);
  const receiver = personName(members, favor.receiver_id, me);
  const needsMe = favor.status === 'pending' && favor.receiver_id === me;
  return (
    <Pressable
      onPress={() => router.push(`/group/${favor.group_id}/favor/${favor.id}`)}
      style={({ pressed }) => [styles.card, needsMe && styles.needsMe, pressed && { opacity: 0.85 }]}>
      <View style={styles.top}>
        <Text style={styles.emoji}>{personEmoji(members, favor.doer_id)}</Text>
        <View style={{ flex: 1 }}>
          <Text style={styles.who} numberOfLines={2}>
            {doer} → {receiver}
          </Text>
          <Text style={type.body} numberOfLines={2}>
            {favor.description}
          </Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={styles.value}>{favor.value_favrs}</Text>
          <Text style={styles.unit}>favrs</Text>
        </View>
      </View>
      <View style={styles.meta}>
        <View style={[styles.pill, favor.status === 'confirmed' && { backgroundColor: colors.ok }]}>
          <Text style={[styles.pillText, favor.status === 'confirmed' && { color: colors.card }]}>
            {STATUS_LABEL[favor.status as keyof typeof STATUS_LABEL] ?? favor.status}
          </Text>
        </View>
        <Text style={type.small}>{timeAgo(favor.created_at)}</Text>
      </View>
      {needsMe && onRespond && (
        <View style={styles.actions}>
          <Button label="Not quite" variant="secondary" small onPress={() => onRespond(false)} disabled={busy} style={{ flex: 1 }} />
          <Button label={`Confirm ${favrs(favor.value_favrs)}`} small onPress={() => onRespond(true)} loading={busy} style={{ flex: 2 }} />
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.card, padding: 16, gap: 10 },
  needsMe: { borderWidth: 3, borderColor: colors.accent },
  top: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  emoji: { fontSize: 30 },
  who: { ...type.small, fontWeight: '700' },
  value: { fontSize: 24, fontWeight: '800', color: colors.ink },
  unit: { fontSize: 15, color: colors.ink },
  meta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pill: { backgroundColor: colors.soft, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 4 },
  pillText: { fontSize: 15, fontWeight: '600', color: colors.ink },
  actions: { flexDirection: 'row', gap: 8 },
});
