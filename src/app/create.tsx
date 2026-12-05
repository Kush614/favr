import { router } from 'expo-router';
import { useState } from 'react';

import { Body, Button, Card, FormError, Input, Label, Screen } from '@/components/ui';
import { useSession } from '@/lib/session';
import { q, supabase } from '@/lib/supabase';

export default function CreateGroup() {
  const { setCurrentGroup } = useSession();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function create() {
    setBusy(true);
    setError(null);
    try {
      const g = await q(supabase.rpc('create_group', { group_name: name.trim() }), 'Create group');
      await setCurrentGroup(g.id);
      router.replace(`/group/${g.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create the group.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      title="New group"
      back
      footer={<Button label="Create group" onPress={create} loading={busy} disabled={!name.trim()} />}>
      <Body>Name it after the people in it. You'll get a 6-letter code to share.</Body>
      <Card style={{ gap: 10 }}>
        <Label>Group name</Label>
        <Input
          value={name}
          onChangeText={setName}
          placeholder="Flatmates, Book club…"
          autoFocus
          maxLength={40}
          returnKeyType="go"
          onSubmitEditing={() => name.trim() && create()}
        />
        <FormError message={error} />
      </Card>
    </Screen>
  );
}
