import { useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { personEmoji, personName } from '@/components/favor-card';
import { Button, Card, Empty, ErrorState, FormError, Input, Loading, Screen } from '@/components/ui';
import { howTo, type HowToResponse } from '@/lib/ai';
import { netBalances } from '@/lib/balances';
import { timeAgo } from '@/lib/favors';
import { keys, useFavors, useGroupRealtime, useMembers, useRequests, useSettlements } from '@/lib/queries';
import { useSession } from '@/lib/session';
import { q, supabase } from '@/lib/supabase';
import { colors, radius, type } from '@/lib/theme';
import type { Request } from '@/lib/types';

export default function Requests() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile } = useSession();
  const me = profile?.id ?? '';
  const members = useMembers(id);
  const favors = useFavors(id);
  const settlements = useSettlements(id);
  const requests = useRequests(id);
  useGroupRealtime(id);
  const qc = useQueryClient();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // YouTube how-to per request, found by Context.dev.
  const [videos, setVideos] = useState<Record<string, HowToResponse | 'loading' | 'none'>>({});

  async function showHowTo(r: Request) {
    setVideos((v) => ({ ...v, [r.id]: 'loading' }));
    try {
      const res = await howTo(r.text);
      setVideos((v) => ({ ...v, [r.id]: res.url ? res : 'none' }));
    } catch {
      setVideos((v) => ({ ...v, [r.id]: 'none' }));
    }
  }

  function renderVideo(r: Request) {
    const v = videos[r.id];
    if (!v)
      return <Button label="▶︎ Show me how" variant="secondary" small onPress={() => showHowTo(r)} />;
    if (v === 'loading')
      return (
        <View style={styles.vidLoading}>
          <ActivityIndicator color={colors.ink} />
          <Text style={type.small}>Context.dev is finding a tutorial…</Text>
        </View>
      );
    if (v === 'none') return <Text style={type.small}>No tutorial found for this one.</Text>;
    return (
      <Pressable onPress={() => v.url && Linking.openURL(v.url)} style={({ pressed }) => [styles.vid, pressed && { opacity: 0.85 }]}>
        {v.thumbnail && <Image source={{ uri: v.thumbnail }} style={styles.thumb} contentFit="cover" transition={200} />}
        <View style={styles.play}><Text style={styles.playIcon}>▶</Text></View>
        <View style={styles.vidMeta}>
          <Text style={[type.small, { fontWeight: '800' }]} numberOfLines={2}>{v.title || 'How-to video'}</Text>
          <Text style={type.small} numberOfLines={1}>{v.channel ? `${v.channel} · ` : ''}YouTube · found by Context.dev</Text>
        </View>
      </Pressable>
    );
  }

  // The member who owes the most gets the spotlight on open asks.
  const topDebtor = useMemo(() => {
    const net = netBalances(members.data?.map((m) => m.id) ?? [], favors.data ?? [], settlements.data ?? []);
    const [id_, v] = Object.entries(net).sort((a, b) => a[1] - b[1])[0] ?? [];
    return v !== undefined && v < 0 ? { id: id_, owes: -v } : null;
  }, [members.data, favors.data, settlements.data]);

  async function run(key: string, fn: () => Promise<unknown>) {
    setBusy(key);
    setError(null);
    try {
      await fn();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      qc.invalidateQueries({ queryKey: keys.requests(id) });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.');
    } finally {
      setBusy(null);
    }
  }

  const ask = () =>
    run('ask', async () => {
      await q(supabase.from('requests').insert({ group_id: id, text: text.trim() }).select().single(), 'Ask');
      setText('');
    });
  const claim = (r: Request) => run(r.id, () => q(supabase.rpc('claim_request', { request_id: r.id }), 'Claim'));
  const done = (r: Request) => run(r.id, () => q(supabase.rpc('complete_request', { request_id: r.id }), 'Done'));

  if (requests.isPending || members.isPending) return <Loading />;
  if (requests.isError)
    return (
      <Screen title="Requests" back>
        <ErrorState message={requests.error.message} onRetry={() => requests.refetch()} />
      </Screen>
    );

  const list = requests.data;
  const open = list.filter((r) => r.status === 'open');
  const claimed = list.filter((r) => r.status === 'claimed');
  const finished = list.filter((r) => r.status === 'done').slice(0, 10);
  const name = (uid: string) => personName(members.data, uid, me);

  return (
    <Screen
      title="Requests"
      back
      footer={
        <View style={{ gap: 8 }}>
          <FormError message={error} />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Input value={text} onChangeText={setText} placeholder="Can someone water my plants?" maxLength={200} style={{ flex: 1 }} />
            <Button label="Ask" onPress={ask} loading={busy === 'ask'} disabled={!text.trim()} />
          </View>
        </View>
      }>
      {topDebtor && open.length > 0 && (
        <Card style={styles.spotlight}>
          <Text style={[type.body, { color: colors.card, fontWeight: '700' }]}>
            {personEmoji(members.data, topDebtor.id)} {topDebtor.id === me ? 'You owe' : `${name(topDebtor.id)} owes`} the most ({topDebtor.owes} favrs).
            {topDebtor.id === me ? ' Grab one to even up!' : ' Perfect chance to even up.'}
          </Text>
        </Card>
      )}

      {list.length === 0 && <Empty emoji="🙋" text="No asks yet. Need a hand with something?" />}

      {open.map((r) => {
        const spotlight = topDebtor?.id === me && r.requester_id !== me;
        return (
          <Card key={r.id} style={spotlight ? { gap: 10, ...styles.highlight } : { gap: 10 }}>
            <Text style={styles.who}>
              {personEmoji(members.data, r.requester_id)} {name(r.requester_id)} · {timeAgo(r.created_at)}
            </Text>
            <Text style={type.body}>{r.text}</Text>
            {renderVideo(r)}
            {r.requester_id !== me && (
              <Button label="I'll do it" small variant={spotlight ? 'primary' : 'secondary'} loading={busy === r.id} onPress={() => claim(r)} />
            )}
          </Card>
        );
      })}

      {claimed.length > 0 && <Text style={styles.section}>On it</Text>}
      {claimed.map((r) => {
        const involved = me === r.requester_id || me === r.claimed_by;
        return (
          <Card key={r.id} style={{ gap: 10 }}>
            <Text style={type.body}>{r.text}</Text>
            <Text style={styles.who}>
              {personEmoji(members.data, r.claimed_by ?? '')} {name(r.claimed_by ?? '')} {r.claimed_by === me ? 'are' : 'is'} doing this for {name(r.requester_id)}
            </Text>
            {renderVideo(r)}
            {involved && <Button label="Mark done" small variant="secondary" loading={busy === r.id} onPress={() => done(r)} />}
          </Card>
        );
      })}

      {finished.length > 0 && <Text style={styles.section}>Done</Text>}
      {finished.map((r) => (
        <Card key={r.id} style={{ gap: 8, backgroundColor: colors.soft }}>
          <Text style={type.body}>✓ {r.text}</Text>
          <Text style={styles.who}>{name(r.claimed_by ?? '')} helped {name(r.requester_id)}</Text>
          {(me === r.requester_id || me === r.claimed_by) && r.claimed_by && (
            <Button
              label="Log it as a favor"
              small
              variant="secondary"
              onPress={() =>
                router.push({
                  pathname: '/group/[id]/add',
                  params: { id, doer: r.claimed_by!, receiver: r.requester_id, description: r.text },
                })
              }
            />
          )}
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { ...type.body, fontWeight: '800', fontSize: 20 },
  who: { ...type.small, fontWeight: '600' },
  spotlight: { backgroundColor: colors.accent },
  vid: { borderRadius: 20, overflow: 'hidden', backgroundColor: colors.soft },
  thumb: { width: '100%', aspectRatio: 16 / 9 },
  play: { position: 'absolute', top: 12, left: 12, width: 44, height: 44, borderRadius: radius.pill, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  playIcon: { color: colors.card, fontSize: 18, marginLeft: 3 },
  vidMeta: { padding: 12, gap: 2 },
  vidLoading: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.soft, borderRadius: 20, padding: 12 },
  highlight: { borderWidth: 3, borderColor: colors.accent, borderRadius: radius.card },
});
