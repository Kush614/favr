import { StyleSheet, Text, View } from 'react-native';

import type { Transfer } from '@/lib/balances';
import type { MemberProfile } from '@/lib/queries';
import { colors, type } from '@/lib/theme';

import { personEmoji, personName } from './favor-card';
import { Card } from './ui';

export function BalanceList({ members, net, me }: { members: MemberProfile[]; net: Record<string, number>; me?: string }) {
  const sorted = [...members].sort((a, b) => (net[b.id] ?? 0) - (net[a.id] ?? 0));
  return (
    <Card style={{ gap: 12 }}>
      {sorted.map((m) => {
        const n = net[m.id] ?? 0;
        return (
          <View key={m.id} style={styles.row}>
            <Text style={{ fontSize: 26 }}>{m.avatar_emoji}</Text>
            <Text style={[type.body, { flex: 1, fontWeight: '600' }]} numberOfLines={1}>
              {m.id === me ? 'You' : m.display_name}
            </Text>
            <Text style={[styles.amount, n > 0 && { color: colors.ok }]}>
              {n === 0 ? 'even' : `${n > 0 ? '+' : '−'}${Math.abs(n)}`}
            </Text>
          </View>
        );
      })}
    </Card>
  );
}

export function WhoOwesWhom({ transfers, members, me }: { transfers: Transfer[]; members: MemberProfile[]; me?: string }) {
  if (transfers.length === 0)
    return (
      <Card style={{ backgroundColor: colors.soft, alignItems: 'center' }}>
        <Text style={[type.body, { fontWeight: '700' }]}>Everyone's even 🌸</Text>
      </Card>
    );
  return (
    <Card style={{ gap: 10, backgroundColor: colors.soft }}>
      {transfers.map((t) => {
        const mine = t.from === me || t.to === me;
        return (
          <Text key={`${t.from}-${t.to}`} style={[type.body, mine && { fontWeight: '800' }]}>
            {personEmoji(members, t.from)} {personName(members, t.from, me)} {t.from === me ? 'owe' : 'owes'}{' '}
            {personName(members, t.to, me)} {personEmoji(members, t.to)}{' '}
            <Text style={{ fontWeight: '800' }}>{t.amount} favrs</Text>
          </Text>
        );
      })}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  amount: { fontSize: 20, fontWeight: '800', color: colors.ink },
});
