import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { personName } from '@/components/favor-card';
import { KindnessMap, type MapPin } from '@/components/kindness-map';
import { Button, Chip, ErrorState, Screen } from '@/components/ui';
import { getCity, locateFavors } from '@/lib/ai';
import { KINDS, OTHER, kindOf } from '@/lib/insights';
import { keys, useFavors, useGroupRealtime, useMembers } from '@/lib/queries';
import { useSession } from '@/lib/session';
import { colors, radius, type } from '@/lib/theme';

export default function KindnessMapScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile } = useSession();
  const favors = useFavors(id);
  const members = useMembers(id);
  const qc = useQueryClient();
  useGroupRealtime(id);
  const [locating, setLocating] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [visible, setVisible] = useState(999);
  const [selected, setSelected] = useState<string | null>(null);
  const [filter, setFilter] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const asked = useRef(false);

  const all = useMemo(
    () =>
      (favors.data ?? [])
        .filter((f): f is MapPin => f.status !== 'declined' && f.lat != null && f.lng != null)
        .sort((a, b) => a.created_at.localeCompare(b.created_at)),
    [favors.data],
  );
  const pins = filter ? all.filter((p) => kindOf(p.description).key === filter) : all;
  const missing = (favors.data ?? []).filter((f) => f.status !== 'declined' && f.lat == null).length;

  async function locate() {
    setLocating(true);
    setError(null);
    try {
      const r = await locateFavors(id, await getCity());
      setNote(r.source === 'context' ? `Context.dev found where ${r.located} favors happened.` : r.source === 'estimate' ? `Estimated ${r.located} places.` : null);
      await qc.invalidateQueries({ queryKey: keys.favors(id) });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not place the favors.');
    } finally {
      setLocating(false);
    }
  }

  // Place any favors that aren't on the map yet, once per visit.
  useEffect(() => {
    if (favors.data && missing > 0 && !asked.current) {
      asked.current = true;
      locate();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [favors.data, missing]);

  useEffect(() => () => { if (timer.current) clearInterval(timer.current); }, []);

  function replay() {
    if (timer.current) clearInterval(timer.current);
    setSelected(null);
    setVisible(0);
    timer.current = setInterval(() => {
      setVisible((v) => {
        if (v >= pins.length) {
          if (timer.current) clearInterval(timer.current);
          return 999;
        }
        return v + 1;
      });
    }, 450);
  }

  const counts = new Map<string, number>();
  for (const p of all) counts.set(kindOf(p.description).key, (counts.get(kindOf(p.description).key) ?? 0) + 1);
  const shown = selected ? all.find((p) => p.id === selected) : visible < pins.length && visible > 0 ? pins[visible - 1] : null;
  const places = new Map<string, number>();
  for (const p of all) if (p.place) places.set(p.place.split(',')[0], (places.get(p.place.split(',')[0]) ?? 0) + 1);
  const topPlaces = [...places.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);

  return (
    <Screen title="Kindness map" back scroll={false}>
      <View style={styles.mapWrap}>
        <KindnessMap pins={pins} visible={visible} selected={selected} onSelect={setSelected} />
        {locating && (
          <View style={styles.overlay}>
            <ActivityIndicator color={colors.ink} />
            <Text style={type.small}>Context.dev is finding where each favor happened…</Text>
          </View>
        )}
        {shown && (
          <Animated.View key={shown.id} entering={FadeInDown} style={styles.callout}>
            <Text style={[type.body, { fontWeight: '800' }]} numberOfLines={2}>
              {kindOf(shown.description).emoji} {shown.description}
            </Text>
            <Text style={type.small} numberOfLines={1}>
              {personName(members.data, shown.doer_id, profile?.id)} → {personName(members.data, shown.receiver_id, profile?.id)}
              {shown.place ? ` · ${shown.place.split(',')[0]}` : ''}
            </Text>
          </Animated.View>
        )}
      </View>
      <ScrollView contentContainerStyle={{ gap: 12, paddingBottom: 12 }}>
        {error && <ErrorState message={error} onRetry={locate} />}
        <View style={styles.row}>
          <Button label="▶︎ Replay our story" onPress={replay} disabled={!pins.length} style={{ flex: 1 }} />
          {missing > 0 && !locating && <Button label="📍 Place more" variant="secondary" onPress={locate} />}
        </View>
        <View style={styles.legend}>
          <Chip label={`All ${all.length}`} active={!filter} onPress={() => { setFilter(null); setSelected(null); }} />
          {[...KINDS, OTHER].filter((k) => counts.get(k.key)).map((k) => (
            <Chip key={k.key} label={`${k.emoji} ${k.label} ${counts.get(k.key)}`} active={filter === k.key} onPress={() => { setFilter(filter === k.key ? null : k.key); setSelected(null); }} />
          ))}
        </View>
        {topPlaces.length > 0 && (
          <View style={styles.card}>
            <Text style={[type.small, { fontWeight: '800' }]}>Where kindness happens most</Text>
            {topPlaces.map(([name, n], i) => (
              <Pressable key={name} onPress={() => setSelected(all.find((p) => p.place?.startsWith(name))?.id ?? null)} style={styles.placeRow}>
                <Text style={styles.rank}>{i + 1}</Text>
                <Text style={[type.body, { flex: 1 }]} numberOfLines={1}>{name}</Text>
                <Text style={[type.small, { fontWeight: '700' }]}>{n} {n === 1 ? 'favor' : 'favors'}</Text>
              </Pressable>
            ))}
          </View>
        )}
        {note && <Text style={type.small}>{note}</Text>}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  mapWrap: { height: 380, borderRadius: radius.card, overflow: 'hidden', borderWidth: 3, borderColor: colors.accent, backgroundColor: colors.soft },
  overlay: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(255,224,255,0.85)', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 24 },
  callout: { position: 'absolute', left: 12, right: 12, bottom: 12, backgroundColor: colors.card, borderRadius: 20, padding: 12, gap: 2 },
  row: { flexDirection: 'row', gap: 8, marginTop: 12 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  card: { backgroundColor: colors.card, borderRadius: radius.card, padding: 16, gap: 8 },
  placeRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rank: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.accent, color: colors.card, textAlign: 'center', lineHeight: 26, fontWeight: '800', overflow: 'hidden' },
});
