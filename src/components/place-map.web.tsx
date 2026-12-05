import { createElement } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius, type } from '@/lib/theme';

/**
 * Web version of the place map (react-native-maps is native-only): a real OpenStreetMap street map via
 * Leaflet with a pin on the place Boat's agent found. The iPhone uses Apple Maps.
 */
export function PlaceMap({ lat, lng, title, subtitle }: { lat: number; lng: number; title: string; subtitle?: string }) {
  const label = (title + (subtitle ? ` · ${subtitle}` : '')).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
  const doc = `<!doctype html><html><head><meta charset="utf-8"/>
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>html,body,#m{margin:0;height:100%;background:${colors.soft}}
.leaflet-tile-pane{filter:saturate(.35) sepia(.25) hue-rotate(275deg) brightness(1.04)}
.pin{width:40px;height:40px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:${colors.accent};border:3px solid #fff;box-shadow:0 2px 6px rgba(74,16,72,.4);display:flex;align-items:center;justify-content:center}
.pin span{transform:rotate(45deg);font-size:18px}
.leaflet-tooltip{font:700 12px -apple-system,system-ui;color:${colors.ink};border-radius:10px}</style></head>
<body><div id="m"></div><script>
var m=L.map('m',{zoomControl:false,dragging:false,scrollWheelZoom:false}).setView([${lat},${lng}],16);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap'}).addTo(m);
L.marker([${lat},${lng}],{icon:L.divIcon({className:'',html:'<div class="pin"><span>🎁</span></div>',iconSize:[40,40],iconAnchor:[20,40]})}).addTo(m)
 .bindTooltip("${label}",{permanent:true,direction:'top',offset:[0,-42]});
</script></body></html>`;
  return (
    <View style={{ gap: 4 }}>
      <View style={styles.wrap}>
        {createElement('iframe', { srcDoc: doc, title: 'Place map', style: { border: 0, width: '100%', height: '100%' } })}
      </View>
      <Pressable onPress={() => Linking.openURL(`https://maps.apple.com/?ll=${lat},${lng}&q=${encodeURIComponent(title)}`)}>
        <Text style={[type.small, { textDecorationLine: 'underline' }]}>Open in Maps</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { height: 200, borderRadius: radius.card, overflow: 'hidden', borderWidth: 3, borderColor: colors.accent, backgroundColor: colors.soft },
});
