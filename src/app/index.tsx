import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Card, ErrorState, FormError, Input, Label } from '@/components/ui';
import { useSession } from '@/lib/session';
import { supabaseConfigured } from '@/lib/supabase';
import { colors, radius, type } from '@/lib/theme';

export const EMOJIS = ['🦩', '🌸', '🍓', '🐷', '🦄', '🍑', '🌷', '🐙'];

export default function Welcome() {
  const { profile, currentGroupId, saveProfile } = useSession();
  const [name, setName] = useState(profile?.display_name ?? '');
  const [emoji, setEmoji] = useState(profile?.avatar_emoji ?? EMOJIS[0]);
  const [busy, setBusy] = useState<'create' | 'join' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const ready = name.trim().length > 0;

  if (profile && currentGroupId) return <Redirect href={`/group/${currentGroupId}`} />;

  async function go(next: 'create' | 'join') {
    setBusy(next);
    setError(null);
    try {
      await saveProfile(name, emoji);
      router.push(next === 'create' ? '/create' : '/join');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.');
    } finally {
      setBusy(null);
    }
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.top}>
          <Text style={styles.wordmark}>favr</Text>
          <Text style={styles.tagline}>The friendly ledger of who did what for whom.</Text>
        </View>

        {!supabaseConfigured ? (
          <ErrorState message="favr isn't connected to its server yet. Add the Supabase URL and anon key to .env." />
        ) : (
          <Card style={{ gap: 10 }}>
            <Label>Your name</Label>
            <Input
              value={name}
              onChangeText={setName}
              placeholder="Sam"
              autoCapitalize="words"
              returnKeyType="done"
              maxLength={24}
              style={{ marginBottom: 8 }}
            />
            <Label>Pick your emoji</Label>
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
            <FormError message={error} />
          </Card>
        )}

        <View style={styles.actions}>
          <Button
            label="Join with a code"
            variant="secondary"
            disabled={!ready || !supabaseConfigured || busy === 'create'}
            loading={busy === 'join'}
            onPress={() => go('join')}
          />
          <Button
            label="Start a group"
            disabled={!ready || !supabaseConfigured || busy === 'join'}
            loading={busy === 'create'}
            onPress={() => go('create')}
          />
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
  emojiRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  emoji: { width: 48, height: 48, borderRadius: radius.pill, backgroundColor: colors.soft, alignItems: 'center', justifyContent: 'center' },
  emojiActive: { backgroundColor: colors.accent },
  emojiText: { fontSize: 24 },
  actions: { gap: 12, paddingTop: 20, paddingBottom: 12 },
});
