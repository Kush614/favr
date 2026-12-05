import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Share, StyleSheet, Text, View } from 'react-native';

import { BalanceList, WhoOwesWhom } from '@/components/balances';
import { Confetti } from '@/components/confetti';
import { FavorRow } from '@/components/favor-card';
import { Button, Card, Chip, Empty, ErrorState, Loading, Screen } from '@/components/ui';
import { netBalances, simplify } from '@/lib/balances';
import { respondFavor } from '@/lib/favors';
import { keys, useFavors, useGroup, useGroupRealtime, useMembers, useSettlements } from '@/lib/queries';
import { useSession } from '@/lib/session';
import { colors, type } from '@/lib/theme';

export default function GroupHome() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile, setCurrentGroup } = useSession();
  const me = profile?.id;
  const group = useGroup(id);
  const members = useMembers(id);
  const favors = useFavors(id);
  const settlements = useSettlements(id);
  const qc = useQueryClient();
  useGroupRealtime(id);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [celebrate, setCelebrate] = useState(0);
  const [respondError, setRespondError] = useState<string | null>(null);

  const { net, transfers } = useMemo(() => {
    const n = netBalances(members.data?.map((m) => m.id) ?? [], favors.data ?? [], settlements.data ?? []);
    return { net: n, transfers: simplify(n) };
  }, [members.data, favors.data, settlements.data]);

  async function leave() {
    await setCurrentGroup(null);
    router.replace('/');
  }

  async function respond(favorId: string, accept: boolean) {
    setBusyId(favorId);
    setRespondError(null);
    try {
      await respondFavor(favorId, accept);
      if (accept) setCelebrate((c) => c + 1);
      qc.invalidateQueries({ queryKey: keys.favors(id) });
    } catch (e) {
      setRespondError(e instanceof Error ? e.message : 'Could not update.');
    } finally {
      setBusyId(null);
    }
  }

  if (group.isPending) return <Loading />;
  if (group.isError)
    return (
      <Screen back>
        <ErrorState message={group.error.message} onRetry={() => group.refetch()} />
        <Button label="Back to start" variant="secondary" onPress={leave} />
      </Screen>
    );

  const g = group.data;
  const invite = () => Share.share({ message: `Join "${g.name}" on favr with code ${g.invite_code}` });
  const waitingOnMe = favors.data?.filter((f) => f.status === 'pending' && f.receiver_id === me) ?? [];
  const rest = favors.data?.filter((f) => !(f.status === 'pending' && f.receiver_id === me)) ?? [];
  const alone = members.data?.length === 1;

  return (
    <View style={{ flex: 1 }}>
      <Screen
        title={g.name}
        right={<Chip label="Switch" onPress={leave} />}
        footer={<Button label="Add a favor" onPress={() => router.push(`/group/${id}/add`)} disabled={alone} />}>
        {waitingOnMe.length > 0 && (
          <>
            <Text style={styles.section}>Needs your OK</Text>
            {respondError && <ErrorState message={respondError} />}
            {waitingOnMe.map((f) => (
              <FavorRow
                key={f.id}
                favor={f}
                members={members.data}
                me={me}
                busy={busyId === f.id}
                onRespond={(ok) => respond(f.id, ok)}
              />
            ))}
          </>
        )}

        {!alone && (
          <View style={styles.nav}>
            <Chip label="🤝 Settle up" onPress={() => router.push(`/group/${id}/settle`)} />
            <Chip label="🙋 Requests" onPress={() => router.push(`/group/${id}/requests`)} />
            <Chip label="🕒 Activity" onPress={() => router.push(`/group/${id}/activity`)} />
          </View>
        )}

        <Card style={styles.codeCard}>
          <View style={{ flex: 1 }}>
            <Text style={type.small}>Invite code</Text>
            <Text style={styles.code} selectable>
              {g.invite_code}
            </Text>
          </View>
          <Button label="Share" variant="secondary" small onPress={invite} />
        </Card>

        {members.data && members.data.length > 1 && favors.data && settlements.data && (
          <>
            <Text style={styles.section}>Balances</Text>
            <BalanceList members={members.data} net={net} me={me} />
            <Text style={styles.section}>Who owes whom</Text>
            <WhoOwesWhom transfers={transfers} members={members.data} me={me} />
          </>
        )}
        {settlements.isError && <ErrorState message={settlements.error.message} onRetry={() => settlements.refetch()} />}
        {alone && (
          <View style={styles.memberRow}>
            {members.data?.map((m) => (
              <View key={m.id} style={styles.member}>
                <Text style={{ fontSize: 28 }}>{m.avatar_emoji}</Text>
                <Text style={styles.memberName} numberOfLines={1}>You</Text>
              </View>
            ))}
          </View>
        )}
        {members.isError && <ErrorState message={members.error.message} onRetry={() => members.refetch()} />}

        <Text style={styles.section}>Favors</Text>
        {favors.isPending && <Loading label="Loading favors…" />}
        {favors.isError && <ErrorState message={favors.error.message} onRetry={() => favors.refetch()} />}
        {favors.data && favors.data.length === 0 && (
          <Empty
            emoji={alone ? '💌' : '🌷'}
            text={alone ? 'Share the code so friends can join.' : 'No favors yet. Who did something nice lately?'}
          />
        )}
        {rest.map((f) => (
          <FavorRow key={f.id} favor={f} members={members.data} me={me} />
        ))}
      </Screen>
      {celebrate > 0 && <Confetti key={celebrate} />}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { ...type.body, fontWeight: '800', fontSize: 20, marginTop: 4 },
  codeCard: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
  code: { fontSize: 28, fontWeight: '800', letterSpacing: 6, color: colors.ink },
  nav: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  memberRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  member: { alignItems: 'center', width: 64 },
  memberName: { fontSize: 15, color: colors.ink, fontWeight: '600' },
});
