import { router } from 'expo-router';
import { useState } from 'react';

import { Body, Button, Card, FormError, Input, Label, Screen } from '@/components/ui';
import { useSession } from '@/lib/session';
import { q, supabase } from '@/lib/supabase';

export default function JoinGroup() {
  const { setCurrentGroup } = useSession();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const valid = /^[A-Z2-9]{6}$/.test(code);

  async function join() {
    setBusy(true);
    setError(null);
    try {
      const g = await q(supabase.rpc('join_group', { code }), 'Join group');
      await setCurrentGroup(g.id);
      router.replace(`/group/${g.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not join.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen title="Join a group" back footer={<Button label="Join" onPress={join} loading={busy} disabled={!valid} />}>
      <Body>Ask a friend for their group's 6-letter code.</Body>
      <Card style={{ gap: 10 }}>
        <Label>Invite code</Label>
        <Input
          value={code}
          onChangeText={(t) => setCode(t.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
          placeholder="ABC234"
          autoFocus
          autoCapitalize="characters"
          autoCorrect={false}
          style={{ fontSize: 28, letterSpacing: 6, textAlign: 'center', fontWeight: '700' }}
          returnKeyType="go"
          onSubmitEditing={() => valid && join()}
        />
        <FormError message={error} />
      </Card>
    </Screen>
  );
}
