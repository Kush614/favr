import { useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, Text, View } from 'react-native';

import { Confetti } from '@/components/confetti';
import { personEmoji, personName } from '@/components/favor-card';
import { PlaceMap } from '@/components/place-map';
import { Body, Button, Card, Empty, ErrorState, FormError, Input, Loading, Screen } from '@/components/ui';
import { netBalances, simplify, type Transfer } from '@/lib/balances';
import { getCity, settleAgent, type SettleAgentResponse } from '@/lib/ai';
import { favrs } from '@/lib/favors';
import { keys, useFavors, useMembers, useSettlements } from '@/lib/queries';
import { useSession } from '@/lib/session';
import { q, supabase } from '@/lib/supabase';
import { colors, type } from '@/lib/theme';

export default function SettleUp() {
  const { id, auto } = useLocalSearchParams<{ id: string; auto?: string }>();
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
  // "Settle for me" agent run, keyed by the transfer it is settling.
  const [agent, setAgent] = useState<{ key: string; res: SettleAgentResponse; startedAt: number } | null>(null);
  const [agentBusy, setAgentBusy] = useState(false);
  const poll = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => () => { if (poll.current) clearInterval(poll.current); }, []);

  async function startAgent(t: Transfer, toName: string) {
    const key = `${t.from}-${t.to}`;
    setAgentBusy(true);
    setAgent({ key, startedAt: Date.now(), res: { state: 'starting', sandbox_id: '', progress: 'Starting a browser in the cloud…' } });
    try {
      const res = await settleAgent({ action: 'start', amount: t.amount, city: await getCity(), to_name: toName });
      setAgent({ key, startedAt: Date.now(), res });
      if (res.state === 'running' && res.prompt_id) {
        const { sandbox_id, prompt_id } = res;
        let ticks = 0;
        poll.current = setInterval(async () => {
          ticks++;
          try {
            const next = await settleAgent({ action: 'status', sandbox_id, prompt_id });
            setAgent((a) => (a && a.key === key ? { ...a, res: next } : a));
            if (next.state === 'done' || next.state === 'failed') {
              if (poll.current) clearInterval(poll.current);
              if (next.state === 'done') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            }
          } catch {
            // transient; keep polling
          }
          if (ticks > 100) {
            if (poll.current) clearInterval(poll.current);
            settleAgent({ action: 'cancel', sandbox_id }).catch(() => {});
            setAgent((a) => (a && a.key === key ? { ...a, res: { state: 'failed', error: 'The agent took too long.' } } : a));
          }
        }, 5000);
      }
    } catch (e) {
      setAgent({ key, startedAt: Date.now(), res: { state: 'failed', error: e instanceof Error ? e.message : 'Could not start the agent.' } });
    } finally {
      setAgentBusy(false);
    }
  }

  function cancelAgent() {
    if (poll.current) clearInterval(poll.current);
    const sb = agent?.res && 'sandbox_id' in agent.res ? agent.res.sandbox_id : undefined;
    if (sb) settleAgent({ action: 'cancel', sandbox_id: sb }).catch(() => {});
    setAgent(null);
  }

  async function markAgentSettled(t: Transfer, summary: string) {
    setBusy(true);
    setError(null);
    try {
      await q(
        supabase.from('settlements').insert({
          group_id: id, from_id: t.from, to_id: t.to, amount_favrs: t.amount, method: 'agent', note: summary.slice(0, 200),
        }).select().single(),
        'Record settlement',
      );
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setCelebrate((c) => c + 1);
      setAgent(null);
      qc.invalidateQueries({ queryKey: keys.settlements(id) });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not record it.');
    } finally {
      setBusy(false);
    }
  }

  const transfers = useMemo(
    () => simplify(netBalances(members.data?.map((m) => m.id) ?? [], favors.data ?? [], settlements.data ?? [])),
    [members.data, favors.data, settlements.data],
  );

  // Arriving from the home "Who should I thank?" nudge: start the agent for that friend right away.
  const autoStarted = useRef(false);
  useEffect(() => {
    if (!auto || autoStarted.current || !members.data) return;
    const t = transfers.find((x) => x.from === me && x.to === auto);
    if (!t) return;
    autoStarted.current = true;
    startAgent(t, personName(members.data, auto));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto, transfers, members.data, me]);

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
            {agent?.key === key ? (
              <View style={styles.agentBox}>
                {agent.res.state === 'done' ? (
                  <>
                    <Text style={[type.body, { fontWeight: '800' }]}>Found one ✨</Text>
                    {agent.res.lat != null && agent.res.lng != null && (
                      <PlaceMap lat={agent.res.lat} lng={agent.res.lng} title={agent.res.place ?? 'Treat'} subtitle={agent.res.address ?? undefined} />
                    )}
                    {agent.res.place ? <Text style={[type.body, { fontWeight: '700' }]}>📍 {agent.res.place}</Text> : null}
                    {agent.res.address ? <Text style={type.small}>{agent.res.address}</Text> : null}
                    <Text style={type.body}>{agent.res.summary || 'The agent found an option.'}</Text>
                    <Text style={type.small}>Found by an agent in a Boat cloud browser</Text>
                    <Text style={type.small}>Nothing was paid. You finish it yourself.</Text>
                    {agent.res.link && (
                      <Button label="Open and finish" small onPress={() => Linking.openURL((agent.res as { link: string }).link)} />
                    )}
                    <Button label={`Mark ${favrs(t.amount)} settled`} variant="secondary" small loading={busy} onPress={() => markAgentSettled(t, (agent.res as { summary: string }).summary)} />
                    <FormError message={error} />
                  </>
                ) : agent.res.state === 'failed' ? (
                  <>
                    <Text style={type.body}>The agent couldn't finish: {agent.res.error}</Text>
                    <Button label="Try again" variant="secondary" small onPress={() => startAgent(t, personName(members.data, other))} />
                  </>
                ) : (
                  <>
                    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
                      <ActivityIndicator color={colors.ink} />
                      <Text style={[type.body, { flex: 1 }]} numberOfLines={3}>{agent.res.progress}</Text>
                    </View>
                    <Text style={type.small}>Running for {Math.round((Date.now() - agent.startedAt) / 1000)}s · it never pays</Text>
                    <Button label="Stop" variant="secondary" small onPress={cancelAgent} />
                  </>
                )}
              </View>
            ) : (
              <Button label="✨ Settle for me" small loading={agentBusy && agent?.key === key} disabled={!!agent && agent.res.state !== 'done' && agent.res.state !== 'failed'} onPress={() => startAgent(t, personName(members.data, other))} />
            )}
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
  agentBox: { backgroundColor: colors.soft, borderRadius: 24, padding: 14, gap: 8 },
});
