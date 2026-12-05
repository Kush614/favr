import { Linking, Pressable, StyleSheet, Text } from 'react-native';

import { colors, radius, type } from '@/lib/theme';

/** Web stand-in for the native Apple Map (react-native-maps is native-only). */
export function PlaceMap({ lat, lng, title, subtitle }: { lat: number; lng: number; title: string; subtitle?: string }) {
  return (
    <Pressable style={styles.wrap} onPress={() => Linking.openURL(`https://maps.apple.com/?ll=${lat},${lng}&q=${encodeURIComponent(title)}`)}>
      <Text style={{ fontSize: 40 }}>📍</Text>
      <Text style={[type.body, { fontWeight: '800' }]}>{title}</Text>
      {subtitle ? <Text style={type.small}>{subtitle}</Text> : null}
      <Text style={[type.small, { textDecorationLine: 'underline' }]}>Open in Maps</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { height: 180, borderRadius: radius.card, borderWidth: 3, borderColor: colors.accent, backgroundColor: colors.soft, alignItems: 'center', justifyContent: 'center', gap: 4 },
});
