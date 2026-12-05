// Calls to Favr's Edge Functions. Sponsor API keys live only on the server.
import AsyncStorage from '@react-native-async-storage/async-storage';

import { supabase, withTimeout } from './supabase';

export type ParseFavorResponse = {
  transcript: string;
  doer_id: string | null;
  receiver_id: string | null;
  description: string;
  source: 'ai' | 'fallback';
  value_usd?: number | null;
  value_reason?: string;
  privacy?: { route: string; model: string; logged: boolean | null; cost_usd: number | null };
};
export type ValueFavorResponse = {
  value_favrs: number | null;
  reason: string;
  source_url: string | null;
  source: 'context' | 'estimate' | 'photo' | 'none';
  low_usd?: number | null;
  high_usd?: number | null;
  compare?: { label: string; usd: number }[];
};
export type FavorCardResponse = { url: string | null; source: 'runware' | 'cached' | 'fallback' };
export type SettleAgentResponse =
  | { state: 'starting' | 'running'; sandbox_id: string; prompt_id?: string; progress: string }
  | {
      state: 'done';
      sandbox_id: string;
      link: string | null;
      summary: string;
      price_usd: number | null;
      place?: string | null;
      address?: string | null;
      lat?: number | null;
      lng?: number | null;
    }
  | { state: 'failed'; sandbox_id?: string; error: string };

async function invoke<T>(name: string, body: Record<string, unknown>, ms: number): Promise<T> {
  const { data, error } = await withTimeout(supabase.functions.invoke(name, { body }), ms, name);
  if (error) {
    let message = error.message;
    try {
      const ctx = (error as { context?: Response }).context;
      if (ctx && typeof ctx.json === 'function') message = (await ctx.json()).error ?? message;
    } catch {
      // keep the generic message
    }
    throw new Error(message);
  }
  return data as T;
}

export const parseFavor = (body: {
  group_id: string;
  text?: string;
  audio_base64?: string;
  mime?: string;
  image_base64?: string;
  image_mime?: string;
}) =>
  invoke<ParseFavorResponse>('parse-favor', body, 45000);

export const valueFavor = (description: string, city: string) =>
  invoke<ValueFavorResponse>('value-favor', { description, city }, 50000);

export const makeFavorCard = (favorId: string) => invoke<FavorCardResponse>('favor-card', { favor_id: favorId }, 70000);

export const settleAgent = (body: Record<string, unknown>) => invoke<SettleAgentResponse>('settle-agent', body, 60000);

const CITY_KEY = 'favr.city';
export const DEFAULT_CITY = 'San Francisco, CA';
export async function getCity() {
  return (await AsyncStorage.getItem(CITY_KEY)) || DEFAULT_CITY;
}
export async function setCity(city: string) {
  await AsyncStorage.setItem(CITY_KEY, city.trim() || DEFAULT_CITY);
}

export type HowToResponse = { video_id: string | null; url: string | null; title: string; channel: string; thumbnail: string | null };
export const howTo = (text: string) => invoke<HowToResponse>('how-to', { text }, 40000);

export type LocateResponse = { located: number; source: 'context' | 'estimate' | 'cached' };
export const locateFavors = (groupId: string, city: string) =>
  invoke<LocateResponse>('locate-favors', { group_id: groupId, city }, 75000);

export type WrappedSlide = { emoji: string; kicker: string; headline: string; body: string };
export type WrappedResponse = {
  title: string;
  slides: WrappedSlide[];
  cover_url: string | null;
  privacy: { route: string; model: string; logged: boolean | null; cost_usd: number | null } | null;
};
export const getWrapped = (groupName: string, stats: unknown) =>
  invoke<WrappedResponse>('wrapped', { group_name: groupName, stats: stats as Record<string, unknown> }, 50000);
