import { useQuery } from '@tanstack/react-query';

import { q, supabase } from './supabase';
import type { Group, Profile } from './types';

export const keys = {
  group: (id: string) => ['group', id] as const,
  members: (id: string) => ['members', id] as const,
  favors: (id: string) => ['favors', id] as const,
  settlements: (id: string) => ['settlements', id] as const,
  requests: (id: string) => ['requests', id] as const,
};

export function useGroup(id: string) {
  return useQuery({
    queryKey: keys.group(id),
    queryFn: () => q<Group>(supabase.from('groups').select('*').eq('id', id).single(), 'Group'),
  });
}

export type MemberProfile = Profile & { joined_at: string };

export function useMembers(groupId: string) {
  return useQuery({
    queryKey: keys.members(groupId),
    queryFn: async () => {
      const rows = await q(
        supabase.from('group_members').select('joined_at, profiles(*)').eq('group_id', groupId).order('joined_at'),
        'Members',
      );
      return rows
        .filter((r) => r.profiles)
        .map((r) => ({ ...(r.profiles as Profile), joined_at: r.joined_at })) as MemberProfile[];
    },
  });
}
