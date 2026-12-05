import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, Share, StyleSheet, Text, View } from 'react-native';

import { Confetti } from '@/components/confetti';
import { personEmoji, personName } from '@/components/favor-card';
import { Button, ErrorState, FormError, Loading, Screen } from '@/components/ui';
import { makeFavorCard } from '@/lib/ai';
import { favrs, respondFavor, timeAgo } from '@/lib/favors';
import { shareCardImage } from '@/lib/share-card';
import { keys, useMembers } from '@/lib/queries';
import { useSession } from '@/lib/session';
import { q, supabase } from '@/lib/supabase';
import { colors, radius, type } from '@/lib/theme';
import type { Favor } from '@/lib/types';

export default function FavorDetail() {
  const { id, fid } = useLocalSearchParams<{ id: string; fid: string }>();
  const { profile } = useSession();
  const me = profile?.id;
  const members = useMembers(id);
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [celebrate, setCelebrate] = useState(0);
  const [drawing, setDrawing] = useState(false);
  const [sharing, setSharing] = useState(false);

  // Reads from the group's favor list so realtime updates land here too.
  const favor = useQuery({
    queryKey: keys.favors(id),
    queryFn: () =>
      q<Favor[]>(
        supabase.from('favors').select('*').eq('group_id', id).order('created_at', { ascending: false }),
        'Favors',
      ),
    select: (list) => list.find((f) => f.id === fid) ?? null,
  });

  if (favor.isPending) return <Loading />;
  if (favor.isError || !favor.data)
    return (
      <Screen back>
        <ErrorState message={favor.error?.message ?? 'This favor is gone.'} onRetry={() => favor.refetch()} />
      </Screen>
    );

  const f = favor.data;
  const doer = personName(members.data, f.doer_id);
  const receiver = personName(members.data, f.receiver_id);
  const needsMe = f.status === 'pending' && f.receiver_id === me;

  async function respond(accept: boolean) {
    setBusy(true);
    setError(null);
    try {
      await respondFavor(f.id, accept);
      if (accept) {
        setCelebrate((c) => c + 1);
        setDrawing(true);
        setTimeout(() => setDrawing(false), 20000);
      }
      qc.invalidateQueries({ queryKey: keys.favors(id) });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not update.');
    } finally {
      setBusy(false);
    }
  }

  async function drawCard() {
    setDrawing(true);
    try {
      await makeFavorCard(f.id);
      qc.invalidateQueries({ queryKey: keys.favors(id) });
    } catch {
      // The local card stays; nothing else to do.
    } finally {
      setDrawing(false);
    }
  }

  async function shareToInstagram() {
    if (!f.card_image_url) return;
    setSharing(true);
    setError(null);
    try {
      await shareCardImage(f.card_image_url, f.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not share the card.');
    } finally {
      setSharing(false);
    }
  }

  const share = () =>
    Share.share({
      message: `IOU on favr: ${doer} → ${receiver}: "${f.description}" (${favrs(f.value_favrs)}). ${f.status === 'confirmed' ? 'Confirmed ✓' : 'Pending'}${f.card_image_url ? `\n${f.card_image_url}` : ''}`,
    });

  return (
    <View style={{ flex: 1 }}>
      <Screen
        title="Favor"
        back
        footer={
          needsMe ? (
            <View style={{ gap: 10 }}>
              <FormError message={error} />
              <Button label={`Confirm ${favrs(f.value_favrs)}`} onPress={() => respond(true)} loading={busy} />
              <Button label="That's not right" variant="secondary" onPress={() => respond(false)} disabled={busy} />
            </View>
          ) : f.card_image_url ? (
            <View style={{ gap: 10 }}>
              <FormError message={error} />
              <Button label="📸 Share card to Instagram" onPress={shareToInstagram} loading={sharing} />
              <Button label="Share as text" variant="secondary" onPress={share} />
            </View>
          ) : (
            <Button label="Share IOU" onPress={share} />
          )
        }>
        {f.card_image_url ? (
          <Image source={{ uri: f.card_image_url }} style={styles.cardImage} contentFit="cover" transition={300} accessibilityLabel="Illustrated IOU card" />
        ) : null}

        <View style={styles.iou}>
          <Text style={styles.iouLabel}>IOU</Text>
          <Text style={styles.emojis}>
            {personEmoji(members.data, f.doer_id)} → {personEmoji(members.data, f.receiver_id)}
          </Text>
          <Text style={styles.desc}>{f.description}</Text>
          <Text style={styles.names}>
            {doer} did this for {receiver}
          </Text>
          <View style={styles.valueBubble}>
            <Text style={styles.value}>{f.value_favrs}</Text>
            <Text style={styles.unit}>favrs</Text>
          </View>
          {f.value_reason ? <Text style={styles.reason}>{f.value_reason}</Text> : null}
          {f.value_source_url ? (
            <Text style={[styles.reason, { textDecorationLine: 'underline' }]} onPress={() => Linking.openURL(f.value_source_url!)}>
              Source
            </Text>
          ) : null}
        </View>

        {f.status === 'confirmed' && !f.card_image_url && (
          <Button
            label={drawing ? 'Drawing your card…' : '🎨 Draw an illustrated card'}
            variant="secondary"
            small
            loading={drawing}
            onPress={drawCard}
          />
        )}

        <View style={styles.statusRow}>
          <View style={[styles.pill, f.status === 'confirmed' && { backgroundColor: colors.ok }]}>
            <Text style={[styles.pillText, f.status === 'confirmed' && { color: colors.card }]}>
              {f.status === 'pending'
                ? needsMe
                  ? 'Waiting on you'
                  : `Waiting on ${receiver}`
                : f.status === 'confirmed'
                  ? 'Confirmed by both'
                  : 'Declined'}
            </Text>
          </View>
          <Text style={type.small}>{timeAgo(f.created_at)}</Text>
        </View>
      </Screen>
      {celebrate > 0 && <Confetti key={celebrate} />}
    </View>
  );
}

const styles = StyleSheet.create({
  cardImage: { width: '100%', aspectRatio: 1, borderRadius: radius.card, backgroundColor: colors.soft },
  iou: {
    backgroundColor: colors.card,
    borderRadius: radius.card,
    padding: 24,
    alignItems: 'center',
    gap: 10,
    borderWidth: 3,
    borderColor: colors.accent,
    borderStyle: 'dashed',
  },
  iouLabel: { fontSize: 15, fontWeight: '800', letterSpacing: 4, color: colors.accent },
  emojis: { fontSize: 44 },
  desc: { ...type.title, fontSize: 26, textAlign: 'center' },
  names: { ...type.body, textAlign: 'center' },
  valueBubble: {
    backgroundColor: colors.bg,
    borderRadius: radius.pill,
    paddingHorizontal: 24,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  value: { fontSize: 36, fontWeight: '900', color: colors.ink },
  unit: { fontSize: 17, fontWeight: '600', color: colors.ink },
  reason: { ...type.small, textAlign: 'center' },
  statusRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pill: { backgroundColor: colors.soft, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 6 },
  pillText: { fontSize: 15, fontWeight: '700', color: colors.ink },
});
