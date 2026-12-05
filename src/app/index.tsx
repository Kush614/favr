import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, radius, type } from '@/lib/theme';

const EMOJIS = ['🦩', '🌸', '🍓', '🐷', '🦄', '🍑', '🌷', '🐙'];

export default function Welcome() {
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState(EMOJIS[0]);
  const ready = name.trim().length > 0;

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.top}>
          <Text style={styles.wordmark}>favr</Text>
          <Text style={styles.tagline}>The friendly ledger of who did what for whom.</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.label}>Your name</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Sam"
            placeholderTextColor={colors.ink + '80'}
            style={styles.input}
            autoCapitalize="words"
            returnKeyType="done"
            maxLength={24}
          />
          <Text style={styles.label}>Pick your emoji</Text>
          <View style={styles.emojiRow}>
            {EMOJIS.map((e) => (
              <Pressable
                key={e}
                onPress={() => setEmoji(e)}
                style={[styles.emoji, e === emoji && styles.emojiActive]}
                accessibilityLabel={`Emoji ${e}`}>
                <Text style={styles.emojiText}>{e}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.actions}>
          <Pressable style={[styles.secondary, !ready && styles.disabled]} disabled={!ready}>
            <Text style={styles.secondaryText}>Join with a code</Text>
          </Pressable>
          <Pressable style={[styles.primary, !ready && styles.disabled]} disabled={!ready}>
            <Text style={styles.primaryText}>Start a group</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1, paddingHorizontal: 24 },
  top: { flex: 1, justifyContent: 'center' },
  wordmark: { fontSize: 72, fontWeight: '900', color: colors.ink, letterSpacing: -2 },
  tagline: { ...type.body, marginTop: 8, fontSize: 20 },
  card: { backgroundColor: colors.card, borderRadius: radius.card, padding: 20, gap: 10 },
  label: { ...type.small, fontWeight: '600' },
  input: {
    backgroundColor: colors.soft,
    borderRadius: radius.pill,
    paddingHorizontal: 20,
    paddingVertical: 14,
    fontSize: 17,
    color: colors.ink,
    marginBottom: 8,
  },
  emojiRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  emoji: { width: 48, height: 48, borderRadius: radius.pill, backgroundColor: colors.soft, alignItems: 'center', justifyContent: 'center' },
  emojiActive: { backgroundColor: colors.accent },
  emojiText: { fontSize: 24 },
  actions: { gap: 12, paddingTop: 20, paddingBottom: 12 },
  primary: { backgroundColor: colors.accent, borderRadius: radius.pill, paddingVertical: 18, alignItems: 'center' },
  primaryText: { color: colors.card, fontSize: 18, fontWeight: '700' },
  secondary: { backgroundColor: colors.soft, borderRadius: radius.pill, paddingVertical: 18, alignItems: 'center' },
  secondaryText: { color: colors.ink, fontSize: 18, fontWeight: '700' },
  disabled: { opacity: 0.5 },
});
