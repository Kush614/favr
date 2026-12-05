import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

import type { Database } from './database.types';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

export const supabaseConfigured = Boolean(url && anonKey);

export const supabase = createClient<Database>(url || 'http://localhost', anonKey || 'missing', {
  auth: {
    storage: Platform.OS === 'web' && typeof window === 'undefined' ? undefined : AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// Refresh tokens only while the app is in the foreground.
AppState.addEventListener('change', (state) => {
  if (state === 'active') supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});

/** Rejects if the promise takes longer than `ms`. Every network call goes through this. */
export function withTimeout<T>(p: PromiseLike<T>, ms = 12000, label = 'Request'): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`${label} timed out. Check your connection.`)), ms);
    Promise.resolve(p).then(
      (v) => { clearTimeout(t); resolve(v); },
      (e) => { clearTimeout(t); reject(e); },
    );
  });
}

/** Unwraps a Supabase `{ data, error }` result with a timeout. Throws if empty. */
export async function q<T>(p: PromiseLike<{ data: T | null; error: { message: string } | null }>, label?: string): Promise<T> {
  const { data, error } = await withTimeout(p, 12000, label);
  if (error) throw new Error(error.message);
  if (data === null) throw new Error(`${label ?? 'Request'}: nothing found.`);
  return data;
}

/** Like `q` but allows an empty result. */
export async function qMaybe<T>(p: PromiseLike<{ data: T | null; error: { message: string } | null }>, label?: string): Promise<T | null> {
  const { data, error } = await withTimeout(p, 12000, label);
  if (error) throw new Error(error.message);
  return data;
}
