import type { Transfer } from './balances';
import type { MemberProfile } from './queries';
import type { Favor } from './types';

/** Rough favor categories, for the map colours and the Wrapped "most-loved favor" slide. */
export const KINDS = [
  { key: 'rides', label: 'Rides', emoji: '🚗', color: '#E0409F', re: /drove|drive|airport|pick(ed)? ?up|ride|car|flight|sfo/i },
  { key: 'food', label: 'Food', emoji: '🧁', color: '#B8206F', re: /cook|cake|dinner|lunch|breakfast|bowl|meal|bought|coffee|bake/i },
  { key: 'pets', label: 'Pets & plants', emoji: '🐶', color: '#FFBAFF', re: /dog|cat|pet|biscuit|walk|plant|water/i },
  { key: 'home', label: 'Home help', emoji: '🛠️', color: '#4A1048', re: /move|couch|ikea|assembl|fix|parcel|host|clean|bike|shift|lent|lend/i },
] as const;
export const OTHER = { key: 'other', label: 'Kindness', emoji: '💗', color: '#E0409F' } as const;
export function kindOf(description: string) {
  return KINDS.find((k) => k.re.test(description)) ?? OTHER;
}

const nameOf = (members: MemberProfile[], id: string) => members.find((m) => m.id === id)?.display_name ?? 'Someone';

/** Facts for the Friendship Wrapped story. Counts only, never favr totals: it's about showing up. */
export function wrappedStats(members: MemberProfile[], favors: Favor[]) {
  const ok = favors.filter((f) => f.status === 'confirmed');
  const done = new Map<string, number>();
  const pairs = new Map<string, number>();
  const kinds = new Map<string, number>();
  const days = new Map<string, number>();
  for (const f of ok) {
    done.set(f.doer_id, (done.get(f.doer_id) ?? 0) + 1);
    pairs.set(`${f.doer_id}>${f.receiver_id}`, (pairs.get(`${f.doer_id}>${f.receiver_id}`) ?? 0) + 1);
    const k = kindOf(f.description).label;
    kinds.set(k, (kinds.get(k) ?? 0) + 1);
    const d = new Date(f.created_at).toLocaleDateString('en-US', { weekday: 'long' });
    days.set(d, (days.get(d) ?? 0) + 1);
  }
  const top = <K,>(m: Map<K, number>) => [...m.entries()].sort((a, b) => b[1] - a[1])[0];
  const mvp = top(done);
  const pair = top(pairs);
  const kind = top(kinds);
  const day = top(days);
  return {
    members: members.map((m) => m.display_name),
    confirmed_favors: ok.length,
    mvp: mvp ? { name: nameOf(members, mvp[0]), favors_done: mvp[1] } : null,
    most_loved_favor_type: kind ? { type: kind[0], count: kind[1] } : null,
    sweetest_pair: pair ? { helper: nameOf(members, pair[0].split('>')[0]), helped: nameOf(members, pair[0].split('>')[1]), times: pair[1] } : null,
    kindest_weekday: day ? day[0] : null,
    example_favors: ok.slice(0, 8).map((f) => f.description),
  };
}

/** "Who should I thank?" The friend I'm most behind with, and how often they showed up for me. */
export function thankNudge(me: string | undefined, transfers: Transfer[], favors: Favor[]) {
  if (!me) return null;
  const ok = favors.filter((f) => f.status === 'confirmed' && f.receiver_id === me);
  // Prefer the friend who has actually done the most for me among those I'm behind with.
  const ranked = transfers
    .filter((t) => t.from === me)
    .map((t) => {
      const theirs = ok.filter((f) => f.doer_id === t.to);
      return { to: t.to, amount: t.amount, times: theirs.length, last: theirs[0]?.description ?? null };
    })
    .sort((a, b) => b.times - a.times || b.amount - a.amount);
  return ranked[0] ?? null;
}
