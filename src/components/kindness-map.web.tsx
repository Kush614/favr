import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { kindOf } from '@/lib/insights';
import { colors, radius, type } from '@/lib/theme';
import type { Favor } from '@/lib/types';

export type MapPin = Favor & { lat: number; lng: number };

/** Web stand-in (react-native-maps is native-only): a plotted "map" of the pins on a pink grid. */
export function KindnessMap({ pins, visible, selected, onSelect }: { pins: MapPin[]; visible: number; selected: string | null; onSelect: (id: string) => void }) {
  if (!pins.length) return <View style={[StyleSheet.absoluteFill, styles.bg]} />;
  const lats = pins.map((p) => p.lat), lngs = pins.map((p) => p.lng);
  const [a, b, c, d] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)];
  return (
    <ScrollView style={[StyleSheet.absoluteFill, styles.bg]} contentContainerStyle={{ flex: 1 }}>
      {pins.slice(0, visible).map((p, i) => (
        <Text
          key={p.id}
          onPress={() => onSelect(p.id)}
          style={[styles.pin, {
            top: `${8 + (1 - (p.lat - a) / Math.max(1e-6, b - a)) * 80}%`,
            left: `${6 + ((p.lng - c) / Math.max(1e-6, d - c)) * 80 + (i % 3) * 1.5}%`,
            opacity: selected && selected !== p.id ? 0.5 : 1,
          }]}>
          {kindOf(p.description).emoji}
        </Text>
      ))}
      <Text style={[type.small, styles.note]}>Map preview · the iPhone shows a live Apple Map</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  bg: { backgroundColor: colors.soft, borderRadius: radius.card },
  pin: { position: 'absolute', fontSize: 26 },
  note: { position: 'absolute', bottom: 8, left: 12 },
});
