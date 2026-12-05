import { router, useLocalSearchParams } from 'expo-router';
import { Share, StyleSheet, Text, View } from 'react-native';

import { Button, Card, Chip, ErrorState, Label, Loading, Screen } from '@/components/ui';
import { useGroup, useMembers } from '@/lib/queries';
import { useSession } from '@/lib/session';
import { colors, type } from '@/lib/theme';

export default function GroupHome() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile, setCurrentGroup } = useSession();
  const group = useGroup(id);
  const members = useMembers(id);

  async function leave() {
    await setCurrentGroup(null);
    router.replace('/');
  }

  if (group.isPending) return <Loading />;
  if (group.isError)
    return (
      <Screen back>
        <ErrorState message={group.error.message} onRetry={() => group.refetch()} />
        <Button label="Back to start" variant="secondary" onPress={leave} />
      </Screen>
    );

  const g = group.data;
  const invite = () =>
    Share.share({ message: `Join "${g.name}" on favr with code ${g.invite_code}` });

  return (
    <Screen title={g.name} right={<Chip label="Switch" onPress={leave} />}>
      <Card style={styles.codeCard}>
        <Label>Invite code</Label>
        <Text style={styles.code} selectable>{g.invite_code}</Text>
        <Button label="Share invite" variant="secondary" small onPress={invite} />
      </Card>

      <Text style={styles.section}>Members</Text>
      {members.isPending && <Loading label="Loading members…" />}
      {members.isError && <ErrorState message={members.error.message} onRetry={() => members.refetch()} />}
      {members.data?.map((m) => (
        <Card key={m.id} style={styles.row}>
          <Text style={{ fontSize: 28 }}>{m.avatar_emoji}</Text>
          <Text style={[type.body, { flex: 1, fontWeight: '600' }]}>
            {m.display_name}
            {m.id === profile?.id ? ' (you)' : ''}
          </Text>
        </Card>
      ))}
      {members.data?.length === 1 && (
        <View style={styles.hint}>
          <Text style={type.small}>Share the code so friends can join.</Text>
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  codeCard: { alignItems: 'center', gap: 8 },
  code: { fontSize: 40, fontWeight: '800', letterSpacing: 8, color: colors.ink },
  section: { ...type.body, fontWeight: '700', fontSize: 20, marginTop: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14 },
  hint: { alignItems: 'center' },
});
