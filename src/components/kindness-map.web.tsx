import { createElement, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { kindOf } from '@/lib/insights';
import { colors } from '@/lib/theme';
import type { Favor } from '@/lib/types';

export type MapPin = Favor & { lat: number; lng: number };

const esc = (t: string) => t.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/**
 * Web version of the kindness map (react-native-maps is native-only): a real OpenStreetMap street map
 * via Leaflet, with an emoji pin at each place Context.dev found. The iPhone uses Apple Maps.
 */
export function KindnessMap({ pins, visible, selected }: { pins: MapPin[]; visible: number; selected: string | null; onSelect: (id: string) => void }) {
  const doc = useMemo(() => {
    const shown = pins.slice(0, visible).map((p, i) => ({
      lat: p.lat + (i % 3) * 0.0012,
      lng: p.lng + (i % 2) * 0.0015,
      emoji: kindOf(p.description).emoji,
      label: esc(`${p.description}${p.place ? ` · ${p.place.split(',')[0]}` : ''}`),
      sel: p.id === selected,
    }));
    return `<!doctype html><html><head><meta charset="utf-8"/>
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>html,body,#m{margin:0;height:100%;background:${colors.soft}}
.leaflet-tile-pane{filter:saturate(.35) sepia(.25) hue-rotate(275deg) brightness(1.04)}
.pin{width:34px;height:34px;border-radius:50%;background:#fff;border:3px solid ${colors.accent};display:flex;align-items:center;justify-content:center;font-size:18px;box-shadow:0 2px 6px rgba(74,16,72,.35)}
.pin.sel{background:${colors.accent};transform:scale(1.25)}
.leaflet-tooltip{font:600 12px -apple-system,system-ui;color:${colors.ink};border-radius:10px}</style></head>
<body><div id="m"></div><script>
var pins=${JSON.stringify(shown)};
var m=L.map('m',{zoomControl:false,attributionControl:true});
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap'}).addTo(m);
var b=[];pins.forEach(function(p){var mk=L.marker([p.lat,p.lng],{icon:L.divIcon({className:'',html:'<div class="pin'+(p.sel?' sel':'')+'">'+p.emoji+'</div>',iconSize:[34,34],iconAnchor:[17,17]})}).addTo(m);mk.bindTooltip(p.label);b.push([p.lat,p.lng]);});
if(b.length)m.fitBounds(b,{padding:[36,36]});else m.setView([37.77,-122.42],12);
</script></body></html>`;
  }, [pins, visible, selected]);

  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.soft }]}>
      {createElement('iframe', { srcDoc: doc, title: 'Kindness map', style: { border: 0, width: '100%', height: '100%' } })}
    </View>
  );
}
