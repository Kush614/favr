import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Session } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

import { q, qMaybe, supabase, supabaseConfigured, withTimeout } from './supabase';
import type { Profile } from './types';

const GROUP_KEY = 'favr.currentGroup';

type Ctx = {
  ready: boolean;
  session: Session | null;
  profile: Profile | null;
  currentGroupId: string | null;
  /** Signs in anonymously if needed and saves name + emoji. */
  saveProfile: (name: string, emoji: string) => Promise<Profile>;
  setCurrentGroup: (id: string | null) => Promise<void>;
};

const SessionContext = createContext<Ctx | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [currentGroupId, setGroupId] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        if (!supabaseConfigured) return;
        const [{ data }, gid] = await Promise.all([
          withTimeout(supabase.auth.getSession(), 8000, 'Session'),
          AsyncStorage.getItem(GROUP_KEY),
        ]);
        if (!alive) return;
        setSession(data.session);
        setGroupId(gid);
        if (data.session) {
          const p = await qMaybe(
            supabase.from('profiles').select('*').eq('id', data.session.user.id).maybeSingle(),
            'Profile',
          );
          if (alive) setProfile(p);
        }
      } catch {
        // Offline or slow start: the welcome screen still works and retries on submit.
      } finally {
        if (alive) setReady(true);
      }
    })();
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => { alive = false; sub.subscription.unsubscribe(); };
  }, []);

  const saveProfile = useCallback(async (name: string, emoji: string) => {
    let s = session ?? (await withTimeout(supabase.auth.getSession())).data.session;
    if (!s) {
      const { data, error } = await withTimeout(supabase.auth.signInAnonymously(), 12000, 'Sign in');
      if (error) throw new Error(error.message);
      s = data.session;
      if (!s) throw new Error('Could not start a session.');
      setSession(s);
    }
    const p = await q<Profile>(
      supabase
        .from('profiles')
        .upsert({ id: s.user.id, display_name: name.trim(), avatar_emoji: emoji })
        .select()
        .single(),
      'Save profile',
    );
    setProfile(p);
    return p;
  }, [session]);

  const setCurrentGroup = useCallback(async (id: string | null) => {
    setGroupId(id);
    if (id) await AsyncStorage.setItem(GROUP_KEY, id);
    else await AsyncStorage.removeItem(GROUP_KEY);
  }, []);

  return (
    <SessionContext.Provider value={{ ready, session, profile, currentGroupId, saveProfile, setCurrentGroup }}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession outside SessionProvider');
  return ctx;
}
