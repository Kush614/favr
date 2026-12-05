import { useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Confetti } from '@/components/confetti';
import { personEmoji, personName } from '@/components/favor-card';
import { Body, Button, Card, Empty, ErrorState, FormError, Input, Loading, Screen } from '@/components/ui';
import { netBalances, simplify, type Transfer } from '@/lib/balances';
import { favrs } from '@/lib/favors';
import { keys, useFavors, useMembers, useSettlements } from '@/lib/queries';
import { useSession } from '@/lib/session';
import { q, supabase } from '@/lib/supabase';
import { colors, type } from '@/lib/theme';

export default function SettleUp() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile } = useSession();
  const me = profile?.id ?? '';
  const members = useMembers(id);
  const favors = useFavors(id);
  const settlements = useSettlements(id);
  const qc = useQueryClient();
  const [open, setOpen] = useState<string | null>(null);
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [celebrate, setCelebrate] = useState(0);

  const transfers = useMemo(
    () => simplify(netBalances(members.data?.map((m) => m.id) ?? [], favors.data ?? [], settlements.data ?? [])),
    [members.data, favors.data, settlements.data],
  );

  if (members.isPending || favors.isPending || settlements.isPending) return <Loading />;
  const err = members.error ?? favors.error ?? settlements.error;
  if (err)
    return (
      <Screen title="Settle up" back>
        <ErrorState message={err.message} onRetry={() => { members.refetch(); favors.refetch(); settlements.refetch(); }} />
      </Screen>
    );

  const iOwe = transfers.filter((t) => t.from === me);
  const owedToMe = transfers.filter((t) => t.to === me);

  async function recordCash(t: Transfer) {
    const n = parseInt(amount, 10);
    if (!(n > 0)) return;
    setBusy(true);
    setError(null);
    try {
      await q(
        supabase.from('settlements').insert({
          group_id: id,
          from_id: t.from,
          to_id: t.to,
          amount_favrs: n,
          method: 'cash',
          note: t.from === me ? 'Paid in cash' : 'Received cash',
        }).select().single(),
        'Record payment',
      );
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setCelebrate((c) => c + 1);
      setOpen(null);
      qc.invalidateQueries({ queryKey: keys.settlements(id) });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not record it.');
    } finally {
      setBusy(false);
    }
  }

  function renderRow(t: Transfer, mineToPay: boolean) {
    const other = mineToPay ? t.to : t.from;
    const key = `${t.from}-${t.to}`;
    const isOpen = open === key;
    return (
      <Card key={key} style={{ gap: 12 }}>
        <View style={styles.row}>
          <Text style={{ fontSize: 30 }}>{personEmoji(members.data, other)}</Text>
          <Text style={[type.body, { flex: 1 }]}>
            {mineToPay ? 'You owe ' : ''}
            <Text style={{ fontWeight: '800' }}>{personName(members.data, other)}</Text>
            {mineToPay ? '' : ' owes you'}
          </Text>
          <Text style={[styles.amount, !mineToPay && { color: colors.ok }]}>{t.amount}</Text>
        </View>
        {isOpen ? (
          <View style={{ gap: 8 }}>
            <Input value={amount} onChangeText={(v) => setAmount(v.replace(/[^0-9]/g, '').slice(0, 6))} keyboardType="number-pad" autoFocus />
            <FormError message={error} />
            <View style={styles.actions}>
              <Button label="Cancel" variant="secondary" small onPress={() => setOpen(null)} style={{ flex: 1 }} />
              <Button label={`Record ${favrs(parseInt(amount, 10) || 0)}`} small loading={busy} disabled={!(parseInt(amount, 10) > 0)} onPress={() => recordCash(t)} style={{ flex: 2 }} />
            </View>
          </View>
        ) : mineToPay ? (
          <View style={{ gap: 8 }}>
            <View style={styles.actions}>
              <Button
                label="Return a favor"
                variant="secondary"
                small
                style={{ flex: 1 }}
                onPress={() => router.push({ pathname: '/group/[id]/add', params: { id, doer: me, receiver: other } })}
              />
              <Button label="Paid in cash" variant="secondary" small style={{ flex: 1 }} onPress={() => { setOpen(key); setAmount(String(t.amount)); setError(null); }} />
            </View>
            <Button label="✨ Settle for me (coming soon)" small disabled />
          </View>
        ) : (
          <Button label="They paid me in cash" variant="secondary" small onPress={() => { setOpen(key); setAmount(String(t.amount)); setError(null); }} />
        )}
      </Card>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <Screen title="Settle up" back>
        {iOwe.length === 0 && owedToMe.length === 0 && <Empty emoji="🌸" text="You're even with everyone." />}
        {iOwe.length > 0 && <Text style={styles.section}>You owe</Text>}
        {iOwe.map((t) => renderRow(t, true))}
        {owedToMe.length > 0 && <Text style={styles.section}>Owed to you</Text>}
        {owedToMe.map((t) => renderRow(t, false))}
        <Body style={{ fontSize: 15 }}>Amounts use the simplified plan, so the group needs the fewest payments.</Body>
      </Screen>
      {celebrate > 0 && <Confetti key={celebrate} />}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { ...type.body, fontWeight: '800', fontSize: 20 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  amount: { fontSize: 24, fontWeight: '900', color: colors.ink },
  actions: { flexDirection: 'row', gap: 8 },
});
