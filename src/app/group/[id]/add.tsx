import { useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Body, Button, Card, Chip, ErrorState, FormError, Input, Label, Loading, Screen } from '@/components/ui';
import { keys, useMembers } from '@/lib/queries';
import { useSession } from '@/lib/session';
import { q, supabase } from '@/lib/supabase';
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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Default receiver: the first friend who isn't me.
  useEffect(() => {
    if (!receiver && members.data) {
      const other = members.data.find((m) => m.id !== me);
      if (other) setReceiver(other.id);
    }
  }, [members.data, me, receiver]);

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
            // The receiver is the one who confirms, so if I received it, it's confirmed now.
            status: receiver === me ? 'confirmed' : 'pending',
          })
          .select()
          .single(),
        'Save favor',
      );
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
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
      footer={<Button label={receiver === me ? 'Save favor' : 'Send for confirmation'} onPress={save} loading={busy} disabled={!valid} />}>
      <Card style={{ gap: 10 }}>
        <Label>What happened?</Label>
        <Input
          value={description}
          onChangeText={setDescription}
          placeholder="Drove Sam to the airport"
          maxLength={200}
          multiline
          style={{ borderRadius: 24, minHeight: 56 }}
        />
      </Card>

      <Card style={{ gap: 10 }}>
        <Label>Who did it?</Label>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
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
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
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
        <Label>Worth (1 favr ≈ $1)</Label>
        <Input
          value={value}
          onChangeText={(t) => setValue(t.replace(/[^0-9]/g, '').slice(0, 5))}
          placeholder="25"
          keyboardType="number-pad"
          style={{ fontSize: 24, fontWeight: '700' }}
        />
        <Input value={reason} onChangeText={setReason} placeholder="Why that much? (optional)" maxLength={200} />
        <Body style={{ fontSize: 15 }}>
          {receiver === me
            ? "You received it, so it counts right away."
            : 'It counts once they confirm it.'}
        </Body>
        <FormError message={error} />
      </Card>
    </Screen>
  );
}
