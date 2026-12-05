import * as Haptics from 'expo-haptics';

import { makeFavorCard } from './ai';
import { q, supabase } from './supabase';
import type { Favor } from './types';

export async function respondFavor(favorId: string, accept: boolean) {
  const f = await q<Favor>(supabase.rpc('respond_favor', { favor_id: favorId, accept }), accept ? 'Confirm' : 'Decline');
  Haptics.notificationAsync(accept ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning);
  // Draw the IOU card in the background; realtime brings the URL back. The app has a local card meanwhile.
  if (accept) makeFavorCard(f.id).catch(() => {});
  return f;
}

export function favrs(n: number) {
  return `${n} favr${n === 1 ? '' : 's'}`;
}

export function timeAgo(iso: string) {
  const s = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.round(h / 24)}d ago`;
}
