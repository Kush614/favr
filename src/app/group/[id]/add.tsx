import { useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';

import { MicButton } from '@/components/mic-button';
import { PhotoButton } from '@/components/photo-button';
import { PriceRange } from '@/components/price-range';
import { Body, Button, Card, Chip, ErrorState, FormError, Input, Label, Loading, Screen } from '@/components/ui';
import { getCity, makeFavorCard, parseFavor, setCity as saveCity, valueFavor, type ParseFavorResponse, type ValueFavorResponse } from '@/lib/ai';
import { keys, useMembers } from '@/lib/queries';
import { useSession } from '@/lib/session';
import { q, supabase } from '@/lib/supabase';
import { colors, type } from '@/lib/theme';
import type { Favor } from '@/lib/types';

export default function AddFavor() {
  const params = useLocalSearchParams<{ id: string; doer?: string; receiver?: string; description?: string }>();
  const id = params.id;
  const { profile } = useSession();
  const me = profile?.id ?? '';
  const members = useMembers(id);
  const qc = useQueryClient();

  const [doer, setDoer] = useState(params.doer ?? me);
  const [receiver, setReceiver] = useState(params.receiver ?? '');
  const [description, setDescription] = useState(params.description ?? '');
  const [value, setValue] = useState('');
  const [reason, setReason] = useState('');
  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [parsing, setParsing] = useState(false);
  const [heard, setHeard] = useState<string | null>(null);
  const [aiNote, setAiNote] = useState<string | null>(null);
  const [privacy, setPrivacy] = useState<ParseFavorResponse['privacy'] | null>(null);
  const [city, setCityState] = useState('');
  const [editingCity, setEditingCity] = useState(false);
  const [valuing, setValuing] = useState(false);
  const [suggestion, setSuggestion] = useState<ValueFavorResponse | null>(null);
  const valueTouched = useRef(false);

  useEffect(() => {
    getCity().then(setCityState);
  }, []);

  // Default receiver: the first friend who isn't me.
  useEffect(() => {
    if (!receiver && members.data) {
      const other = members.data.find((m) => m.id !== me);
      if (other) setReceiver(other.id);
    }
  }, [members.data, me, receiver]);

  async function suggestValue(desc: string) {
    if (!desc.trim()) return;
    setValuing(true);
    setSuggestion(null);
    try {
      const s = await valueFavor(desc, city);
      if (s.value_favrs) {
        setSuggestion(s);
        if (!valueTouched.current) applySuggestion(s);
      } else setAiNote('No price suggestion this time. Pick a value yourself.');
    } catch (e) {
      setAiNote(e instanceof Error ? `Couldn't suggest a value: ${e.message}` : "Couldn't suggest a value.");
    } finally {
      setValuing(false);
    }
  }

  function applySuggestion(s: ValueFavorResponse) {
    if (!s.value_favrs) return;
    setValue(String(s.value_favrs));
    setReason(s.reason);
    setSourceUrl(s.source_url);
  }

  async function fill(input: { text?: string; audio_base64?: string; mime?: string; image_base64?: string; image_mime?: string }) {
    setParsing(true);
    setAiNote(null);
    setError(null);
    try {
      const r = await parseFavor({ group_id: id, ...input });
      setHeard(input.audio_base64 ? r.transcript : null);
      setPrivacy(r.privacy ?? null);
      if (r.doer_id) setDoer(r.doer_id);
      if (r.receiver_id) setReceiver(r.receiver_id);
      if (r.description) setDescription(r.description);
      if (r.source === 'fallback') setAiNote('Filled in the simple way. Check who did what.');
      Haptics.selectionAsync();
      if (r.value_usd && r.value_usd > 0) {
        // A value read straight off the photo (e.g. a receipt total) beats a web lookup.
        const s: ValueFavorResponse = {
          value_favrs: Math.max(1, Math.round(r.value_usd)),
          reason: r.value_reason || 'Read from your photo',
          source_url: null,
          source: 'photo',
        };
        setSuggestion(s);
        if (!valueTouched.current) applySuggestion(s);
      } else {
        suggestValue(r.description || r.transcript);
      }
    } catch (e) {
      setAiNote(e instanceof Error ? e.message : 'Could not understand that. Type it instead.');
    } finally {
      setParsing(false);
    }
  }

  const amount = parseInt(value, 10);
  const involvesMe = doer === me || receiver === me;
  const valid = doer && receiver && doer !== receiver && description.trim() && amount > 0 && involvesMe;

  async function save() {
    setBusy(true);
    setError(null);
    try {
      const f = await q<Favor>(
        supabase
          .from('favors')
          .insert({
            group_id: id,
            doer_id: doer,
            receiver_id: receiver,
            description: description.trim(),
            value_favrs: amount,
            value_reason: reason.trim() || null,
            value_source_url: sourceUrl,
            // The receiver is the one who confirms, so if I received it, it's confirmed now.
            status: receiver === me ? 'confirmed' : 'pending',
          })
          .select()
          .single(),
        'Save favor',
      );
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      if (f.status === 'confirmed') makeFavorCard(f.id).catch(() => {});
      qc.invalidateQueries({ queryKey: keys.favors(id) });
      router.replace(`/group/${id}/favor/${f.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save the favor.');
    } finally {
      setBusy(false);
    }
  }

  if (members.isPending) return <Loading />;
  if (members.isError)
    return (
      <Screen title="Add favor" back>
        <ErrorState message={members.error.message} onRetry={() => members.refetch()} />
      </Screen>
    );

  const list = members.data;
  if (list.length < 2)
    return (
      <Screen title="Add favor" back>
        <ErrorState message="You're the only one here. Share the invite code first, then log favors together." />
      </Screen>
    );

  return (
    <Screen
      title="Add favor"
      back
      footer={<Button label={receiver === me ? 'Save favor' : 'Send for confirmation'} onPress={save} loading={busy} disabled={!valid || parsing} />}>
      <Card style={{ gap: 12 }}>
        <View style={styles.talkRow}>
          <View style={styles.tool}>
            <MicButton busy={parsing} onAudio={(b64, mime) => fill({ audio_base64: b64, mime })} onError={setAiNote} />
            <Text style={styles.toolLabel}>Say it</Text>
          </View>
          <View style={styles.tool}>
            <PhotoButton source="camera" busy={parsing} onPhoto={(b64, mime) => fill({ image_base64: b64, image_mime: mime })} onError={setAiNote} />
            <Text style={styles.toolLabel}>Camera</Text>
          </View>
          <View style={styles.tool}>
            <PhotoButton source="library" busy={parsing} onPhoto={(b64, mime) => fill({ image_base64: b64, image_mime: mime })} onError={setAiNote} />
            <Text style={styles.toolLabel}>Gallery</Text>
          </View>
        </View>
        <Body style={{ fontSize: 15, textAlign: 'center' }}>
          {parsing ? 'Working it out…' : 'Say what happened, or use a photo or receipt.'}
        </Body>
        {heard && <Text style={styles.heard}>Heard: "{heard}"</Text>}
        <Label>What happened?</Label>
        <Input
          value={description}
          onChangeText={setDescription}
          placeholder="Drove Sam to the airport"
          maxLength={200}
          multiline
          style={{ borderRadius: 24, minHeight: 56 }}
        />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button
            label="✨ Fill in from this"
            variant="secondary"
            small
            style={{ flex: 1 }}
            disabled={!description.trim() || parsing}
            onPress={() => fill({ text: description })}
          />
        </View>
        {privacy && privacy.route === 'trustedrouter' && (
          <View style={styles.privacy}>
            <Text style={styles.privacyTitle}>🔒 Read privately via NYTE TrustedRouter</Text>
            <Text style={type.small}>
              {privacy.logged === false ? 'Prompt not logged' : 'Routed privately'} · {privacy.model.split('/').pop()}
              {privacy.cost_usd != null ? ` · $${privacy.cost_usd.toFixed(5)}` : ''}
            </Text>
          </View>
        )}
        {aiNote && <Text style={styles.note}>{aiNote}</Text>}
      </Card>

      <Card style={{ gap: 10 }}>
        <Label>Who did it?</Label>
        <View style={styles.chips}>
          {list.map((m) => (
            <Chip
              key={m.id}
              label={`${m.avatar_emoji} ${m.id === me ? 'Me' : m.display_name}`}
              active={doer === m.id}
              onPress={() => {
                setDoer(m.id);
                if (receiver === m.id) setReceiver(list.find((o) => o.id !== m.id)?.id ?? '');
              }}
            />
          ))}
        </View>
        <Label>For whom?</Label>
        <View style={styles.chips}>
          {list
            .filter((m) => m.id !== doer)
            .map((m) => (
              <Chip
                key={m.id}
                label={`${m.avatar_emoji} ${m.id === me ? 'Me' : m.display_name}`}
                active={receiver === m.id}
                onPress={() => setReceiver(m.id)}
              />
            ))}
        </View>
        {!involvesMe && <FormError message="You can only log favors you did or received." />}
      </Card>

      <Card style={{ gap: 10 }}>
        <View style={styles.valueHead}>
          <Label>Worth (1 favr ≈ $1)</Label>
          {editingCity ? null : <Chip label={`📍 ${city}`} onPress={() => setEditingCity(true)} />}
        </View>
        {editingCity && (
          <Input
            value={city}
            onChangeText={setCityState}
            autoFocus
            placeholder="Your city"
            returnKeyType="done"
            onSubmitEditing={() => {
              saveCity(city);
              setEditingCity(false);
            }}
            onBlur={() => {
              saveCity(city);
              setEditingCity(false);
            }}
          />
        )}

        {valuing && <Body style={{ fontSize: 15 }}>Checking local prices…</Body>}
        {suggestion?.value_favrs && (
          <View style={styles.suggestion}>
            <Text style={styles.suggestTitle}>
              {suggestion.source === 'estimate' ? 'Estimated' : suggestion.source === 'photo' ? 'From your photo' : 'Suggested'}: {suggestion.value_favrs} favrs
            </Text>
            {suggestion.source === 'context' && (
              <PriceRange value={suggestion.value_favrs} low={suggestion.low_usd} high={suggestion.high_usd} compare={suggestion.compare} />
            )}
            {!!suggestion.reason && <Text style={type.small}>{suggestion.reason}</Text>}
            {suggestion.source === 'context' && <Text style={[type.small, { fontWeight: '700' }]}>Researched live by Context.dev</Text>}
            {suggestion.source_url && (
              <Text style={styles.link} onPress={() => Linking.openURL(suggestion.source_url!)}>
                See source
              </Text>
            )}
            {String(suggestion.value_favrs) !== value && (
              <Button label="Use this" small onPress={() => applySuggestion(suggestion)} />
            )}
          </View>
        )}

        <Input
          value={value}
          onChangeText={(t) => {
            valueTouched.current = true;
            setValue(t.replace(/[^0-9]/g, '').slice(0, 5));
          }}
          placeholder="25"
          keyboardType="number-pad"
          style={{ fontSize: 24, fontWeight: '700' }}
        />
        {!suggestion && !valuing && (
          <Button
            label="Suggest a value"
            variant="secondary"
            small
            disabled={!description.trim()}
            onPress={() => suggestValue(description)}
          />
        )}
        <Body style={{ fontSize: 15 }}>
          {receiver === me ? 'You received it, so it counts right away.' : 'It counts once they confirm it.'}
        </Body>
        <FormError message={error} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  talkRow: { flexDirection: 'row', justifyContent: 'space-around', alignItems: 'flex-start' },
  tool: { alignItems: 'center', gap: 6 },
  toolLabel: { fontSize: 15, fontWeight: '600', color: colors.ink },
  heard: { ...type.small, fontStyle: 'italic' },
  privacy: { backgroundColor: colors.soft, borderRadius: 24, paddingHorizontal: 14, paddingVertical: 10, gap: 2 },
  privacyTitle: { fontSize: 15, fontWeight: '800', color: colors.ink },
  note: { ...type.small, color: colors.accent, fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  valueHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  suggestion: { backgroundColor: colors.soft, borderRadius: 24, padding: 14, gap: 6 },
  suggestTitle: { fontSize: 20, fontWeight: '800', color: colors.ink },
  link: { ...type.small, textDecorationLine: 'underline', fontWeight: '600' },
});
