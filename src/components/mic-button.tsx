import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import { File } from 'expo-file-system';
import * as Haptics from 'expo-haptics';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text } from 'react-native';

import { colors, radius } from '@/lib/theme';

/** Tap to record, tap again to stop. Hands back the recording as base64. */
export function MicButton({
  busy,
  onAudio,
  onError,
}: {
  busy?: boolean;
  onAudio: (base64: string, mime: string) => void;
  onError: (message: string) => void;
}) {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const state = useAudioRecorderState(recorder);

  async function toggle() {
    try {
      if (state.isRecording) {
        await recorder.stop();
        await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        if (!recorder.uri) throw new Error('No recording was saved.');
        if (Platform.OS === 'web') {
          // Web records to a blob: URL (webm); read it with FileReader.
          const blob = await (await fetch(recorder.uri)).blob();
          const dataUrl: string = await new Promise((res, rej) => {
            const r = new FileReader();
            r.onload = () => res(String(r.result));
            r.onerror = () => rej(new Error('Could not read the recording.'));
            r.readAsDataURL(blob);
          });
          onAudio(dataUrl.slice(dataUrl.indexOf(',') + 1), blob.type || 'audio/webm');
          return;
        }
        const base64 = await new File(recorder.uri).base64();
        onAudio(base64, 'audio/m4a');
        return;
      }
      const perm = await AudioModule.requestRecordingPermissionsAsync();
      if (!perm.granted) throw new Error('Allow microphone access in Settings to talk to favr.');
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch (e) {
      onError(e instanceof Error ? e.message : 'Microphone problem.');
    }
  }

  return (
    <Pressable
      onPress={toggle}
      disabled={busy}
      accessibilityLabel={state.isRecording ? 'Stop recording' : 'Record what happened'}
      style={({ pressed }) => [
        styles.mic,
        state.isRecording && styles.recording,
        (pressed || busy) && { opacity: 0.8 },
      ]}>
      {busy ? (
        <ActivityIndicator color={colors.card} />
      ) : (
        <Text style={styles.icon}>{state.isRecording ? '■' : '🎙️'}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  mic: {
    width: 64,
    height: 64,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recording: { backgroundColor: colors.ok, transform: [{ scale: 1.08 }] },
  icon: { fontSize: 26, color: colors.card },
});
