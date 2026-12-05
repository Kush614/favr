import { StyleSheet, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';

import { colors, radius } from '@/lib/theme';

/** Apple Map with a pin on the place Boat's agent found. */
export function PlaceMap({ lat, lng, title, subtitle }: { lat: number; lng: number; title: string; subtitle?: string }) {
  return (
    <View style={styles.wrap}>
      <MapView
        style={StyleSheet.absoluteFill}
        initialRegion={{ latitude: lat, longitude: lng, latitudeDelta: 0.012, longitudeDelta: 0.012 }}
        mapType="mutedStandard"
        tintColor={colors.accent}
        scrollEnabled={false}
        zoomEnabled={false}
        pitchEnabled={false}
        rotateEnabled={false}>
        <Marker coordinate={{ latitude: lat, longitude: lng }} title={title} description={subtitle} pinColor={colors.accent} />
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { height: 180, borderRadius: radius.card, overflow: 'hidden', borderWidth: 3, borderColor: colors.accent, backgroundColor: colors.soft },
});
