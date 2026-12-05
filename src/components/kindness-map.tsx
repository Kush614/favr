import { useEffect, useMemo, useRef } from 'react';
import { StyleSheet } from 'react-native';
import MapView, { Marker } from 'react-native-maps';

import { kindOf } from '@/lib/insights';
import type { Favor } from '@/lib/types';

export type MapPin = Favor & { lat: number; lng: number };

/** Every favor pinned where it happened, on a native Apple Map. Pins in one spot fan out slightly. */
export function KindnessMap({ pins, visible, selected, onSelect }: { pins: MapPin[]; visible: number; selected: string | null; onSelect: (id: string) => void }) {
  const ref = useRef<MapView>(null);
  const placed = useMemo(() => {
    const seen = new Map<string, number>();
    return pins.map((p) => {
      const k = `${p.lat.toFixed(3)},${p.lng.toFixed(3)}`;
      const n = seen.get(k) ?? 0;
      seen.set(k, n + 1);
      const a = n * 2.1;
      return { ...p, lat: p.lat + (n ? Math.sin(a) * 0.0018 * Math.ceil(n / 3) : 0), lng: p.lng + (n ? Math.cos(a) * 0.0022 * Math.ceil(n / 3) : 0) };
    });
  }, [pins]);

  useEffect(() => {
    if (!placed.length) return;
    const t = setTimeout(() => {
      ref.current?.fitToCoordinates(placed.map((p) => ({ latitude: p.lat, longitude: p.lng })), {
        edgePadding: { top: 60, right: 50, bottom: 60, left: 50 },
        animated: true,
      });
    }, 300);
    return () => clearTimeout(t);
  }, [placed]);

  return (
    <MapView ref={ref} style={StyleSheet.absoluteFill} mapType="mutedStandard" showsPointsOfInterests={false}>
      {placed.slice(0, visible).map((p) => (
        <Marker
          key={p.id}
          identifier={p.id}
          coordinate={{ latitude: p.lat, longitude: p.lng }}
          pinColor={kindOf(p.description).color}
          title={`${kindOf(p.description).emoji} ${p.description}`}
          description={p.place ?? undefined}
          onPress={() => onSelect(p.id)}
          opacity={selected && selected !== p.id ? 0.6 : 1}
        />
      ))}
    </MapView>
  );
}
