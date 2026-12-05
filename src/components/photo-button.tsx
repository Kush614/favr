import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';

import { colors, radius } from '@/lib/theme';

/**
 * source="camera": tap takes a photo (long-press opens the gallery).
 * source="library": tap picks from the phone's gallery. Hands back base64 JPEG.
 */
export function PhotoButton({
  source = 'camera',
  busy,
  onPhoto,
  onError,
}: {
  source?: 'camera' | 'library';
  busy?: boolean;
  onPhoto: (base64: string, mime: string) => void;
  onError: (message: string) => void;
}) {
  async function pick(fromLibrary: boolean) {
    try {
      let result: ImagePicker.ImagePickerResult;
      if (fromLibrary) {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) throw new Error('Allow photo access in Settings to upload from your gallery.');
        result = await ImagePicker.launchImageLibraryAsync({ quality: 0.4, base64: true });
      } else {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        result = perm.granted
          ? await ImagePicker.launchCameraAsync({ quality: 0.4, base64: true })
          : await ImagePicker.launchImageLibraryAsync({ quality: 0.4, base64: true });
      }
      if (result.canceled) return;
      const asset = result.assets[0];
      if (!asset?.base64) throw new Error("Couldn't read that photo.");
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      onPhoto(asset.base64, asset.mimeType ?? 'image/jpeg');
    } catch (e) {
      onError(e instanceof Error ? e.message : 'Camera problem.');
    }
  }

  return (
    <Pressable
      onPress={() => pick(source === 'library')}
      onLongPress={source === 'camera' ? () => pick(true) : undefined}
      disabled={busy}
      accessibilityLabel={source === 'library' ? 'Upload a photo or receipt from your gallery' : 'Snap a photo of the favor or a receipt'}
      style={({ pressed }) => [styles.btn, (pressed || busy) && { opacity: 0.8 }]}>
      {busy ? <ActivityIndicator color={colors.ink} /> : <Text style={styles.icon}>{source === 'library' ? '🖼️' : '📷'}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    width: 64,
    height: 64,
    borderRadius: radius.pill,
    backgroundColor: colors.soft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: { fontSize: 26 },
});
