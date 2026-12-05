import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { q, supabase } from './supabase';
import type { Favor, Group, Profile, Request, Settlement } from './types';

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

export function useFavors(groupId: string) {
  return useQuery({
    queryKey: keys.favors(groupId),
    queryFn: () =>
      q<Favor[]>(
        supabase.from('favors').select('*').eq('group_id', groupId).order('created_at', { ascending: false }),
        'Favors',
      ),
  });
}

export function useSettlements(groupId: string) {
  return useQuery({
    queryKey: keys.settlements(groupId),
    queryFn: () =>
      q<Settlement[]>(
        supabase.from('settlements').select('*').eq('group_id', groupId).order('created_at', { ascending: false }),
        'Settlements',
      ),
  });
}

export function useRequests(groupId: string) {
  return useQuery({
    queryKey: keys.requests(groupId),
    queryFn: () =>
      q<Request[]>(
        supabase.from('requests').select('*').eq('group_id', groupId).order('created_at', { ascending: false }),
        'Requests',
      ),
  });
}

/** Live updates: any change in this group's tables refetches the matching query. */
export function useGroupRealtime(groupId: string) {
  const qc = useQueryClient();
  useEffect(() => {
    if (!groupId) return;
    const filter = `group_id=eq.${groupId}`;
    const ch = supabase
      // Unique name per screen: several screens of the same group can be mounted at once.
      .channel(`group:${groupId}:${Math.random().toString(36).slice(2, 10)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'favors', filter }, () =>
        qc.invalidateQueries({ queryKey: keys.favors(groupId) }),
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'settlements', filter }, () =>
        qc.invalidateQueries({ queryKey: keys.settlements(groupId) }),
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'requests', filter }, () =>
        qc.invalidateQueries({ queryKey: keys.requests(groupId) }),
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'group_members', filter }, () =>
        qc.invalidateQueries({ queryKey: keys.members(groupId) }),
      )
      .subscribe((status) => {
        // Catch anything that changed while we were connecting.
        if (status === 'SUBSCRIBED') {
          for (const k of ['favors', 'settlements', 'requests', 'members'] as const)
            qc.invalidateQueries({ queryKey: keys[k](groupId) });
        }
      });
    return () => {
      supabase.removeChannel(ch);
    };
  }, [groupId, qc]);
}
