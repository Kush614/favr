import { StyleSheet, Text, View } from 'react-native';

import { colors, radius, type } from '@/lib/theme';

/** Context.dev market range: low-high bar with the suggested value marked, plus local comparisons. */
export function PriceRange({
  value,
  low,
  high,
  compare,
}: {
  value: number;
  low?: number | null;
  high?: number | null;
  compare?: { label: string; usd: number }[];
}) {
  const items = compare ?? [];
  const lo = Math.min(low ?? value, value, ...items.map((c) => c.usd));
  const hi = Math.max(high ?? value, value, ...items.map((c) => c.usd));
  const span = Math.max(1, hi - lo);
  const pos = (n: number) => `${Math.round(((n - lo) / span) * 100)}%` as const;
  const max = Math.max(value, ...items.map((c) => c.usd), 1);

  return (
    <View style={{ gap: 10 }}>
      {low && high && high > low ? (
        <View style={{ gap: 4 }}>
          <View style={styles.track}>
            <View style={[styles.range, { left: pos(low), width: `${Math.round(((high - low) / span) * 100)}%` }]} />
            <View style={[styles.marker, { left: pos(value) }]} />
          </View>
          <View style={styles.ends}>
            <Text style={type.small}>${low}</Text>
            <Text style={[type.small, { fontWeight: '800' }]}>you: {value}</Text>
            <Text style={type.small}>${high}</Text>
          </View>
        </View>
      ) : null}
      {items.map((c) => (
        <View key={c.label} style={{ gap: 2 }}>
          <View style={styles.cmpHead}>
            <Text style={[type.small, { flex: 1 }]} numberOfLines={1}>{c.label}</Text>
            <Text style={[type.small, { fontWeight: '700' }]}>${c.usd}</Text>
          </View>
          <View style={styles.barTrack}>
            <View style={[styles.bar, { width: `${Math.max(6, Math.round((c.usd / max) * 100))}%` }]} />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 14, borderRadius: radius.pill, backgroundColor: colors.card, justifyContent: 'center' },
  range: { position: 'absolute', height: 14, borderRadius: radius.pill, backgroundColor: colors.bg },
  marker: { position: 'absolute', width: 22, height: 22, marginLeft: -11, borderRadius: radius.pill, backgroundColor: colors.accent, borderWidth: 3, borderColor: colors.card },
  ends: { flexDirection: 'row', justifyContent: 'space-between' },
  cmpHead: { flexDirection: 'row', gap: 8 },
  barTrack: { height: 8, borderRadius: radius.pill, backgroundColor: colors.card },
  bar: { height: 8, borderRadius: radius.pill, backgroundColor: colors.ok },
});
