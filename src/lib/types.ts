import type { Database } from './database.types';

type T = Database['public']['Tables'];
export type Profile = T['profiles']['Row'];
export type Group = T['groups']['Row'];
export type Member = T['group_members']['Row'];
export type Favor = T['favors']['Row'];
export type Settlement = T['settlements']['Row'];
export type Request = T['requests']['Row'];
