import * as FileSystem from 'expo-file-system/legacy';
import * as Haptics from 'expo-haptics';
import * as Sharing from 'expo-sharing';

import { withTimeout } from './supabase';

/**
 * Downloads the Runware IOU card and opens the iOS share sheet with the image itself,
 * so it can go straight to Instagram Stories or Feed (or Messages, WhatsApp...).
 */
export async function shareCardImage(url: string, favorId: string) {
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this device.');
  const dest = `${FileSystem.cacheDirectory}favr-iou-${favorId}.jpg`;
  const info = await FileSystem.getInfoAsync(dest);
  if (!info.exists) await withTimeout(FileSystem.downloadAsync(url, dest), 20000, 'Card download');
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  await Sharing.shareAsync(dest, { mimeType: 'image/jpeg', UTI: 'public.jpeg', dialogTitle: 'Share your favr IOU' });
}
