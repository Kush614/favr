// Loads EXPO_PUBLIC_* from .env for Node scripts. No secrets here: only the public URL and anon key.
import { readFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';

for (const line of readFileSync(new URL('../.env', import.meta.url), 'utf8').split('\n')) {
  const m = line.match(/^([A-Z_]+)=(.*)$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim();
}
export const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
export const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
if (!url || !key) throw new Error('Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY in .env');

/** A fresh anonymous user with a profile. Each gets its own in-memory session. */
export async function newUser(name, emoji) {
  const sb = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await sb.auth.signInAnonymously();
  if (error) throw new Error(`sign in ${name}: ${error.message}`);
  const id = data.user.id;
  const p = await sb.from('profiles').upsert({ id, display_name: name, avatar_emoji: emoji });
  if (p.error) throw new Error(`profile ${name}: ${p.error.message}`);
  return { sb, id, name };
}

export function must(res, label) {
  if (res.error) throw new Error(`${label}: ${res.error.message}`);
  return res.data;
}
