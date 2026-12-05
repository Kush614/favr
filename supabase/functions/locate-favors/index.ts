// locate-favors: puts a group's favors on the kindness map. One batched Context.dev call finds a real,
// plausible place (with coordinates) in the group's city for each favor that has none yet; an LLM
// estimate via TrustedRouter is the fallback. Results are cached on the favor rows.
import { admin, caller, env, fetchT, handler, HttpError, json, llmJson } from '../_shared/util.ts';

type Spot = { i: number; place: string; lat: number; lng: number };
export type LocateResponse = { located: number; source: 'context' | 'estimate' | 'cached' };

Deno.serve(
  handler(async (req) => {
    const { sb } = await caller(req);
    const { group_id, city } = await req.json();
    if (!group_id) throw new HttpError(400, 'group_id required');
    // RLS: this only returns rows if the caller is a member.
    const { data: favors, error } = await sb
      .from('favors')
      .select('id, description')
      .eq('group_id', group_id)
      .neq('status', 'declined')
      .is('lat', null)
      .limit(25);
    if (error) throw new HttpError(500, error.message);
    if (!favors?.length) return json({ located: 0, source: 'cached' } satisfies LocateResponse);

    const where = String(city || 'San Francisco, CA').slice(0, 80);
    const db = admin();
    let located = 0;
    let source: LocateResponse['source'] = 'context';
    let todo = favors;
    for (let pass = 0; pass < 2 && todo.length; pass++) {
    const list = todo.map((f, i) => `${i}. ${f.description}`).join('\n');
    const ask =
      `For each favor between friends living in ${where}, name one real, specific place in or near ${where} ` +
      `where it most plausibly happened (e.g. the airport, a real park, bakery or venue; use a residential ` +
      `neighbourhood for things done at home) with its latitude and longitude. Spread them across the city.\n${list}`;

    let spots: Spot[] = [];
    try {
      const res = await fetchT(
        'https://api.context.dev/v1/web/answers',
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${env('CONTEXT_API_KEY')}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mode: 'fast',
            task: ask,
            json_format: { spots: [{ i: 0, place: '', lat: 0, lng: 0 }] },
            timeoutOpts: { milliseconds: 25000, behavior: 'return-partial' },
          }),
        },
        30000,
      );
      if (!res.ok) throw new Error(`Context.dev ${res.status}`);
      spots = (await res.json()).json_content?.spots ?? [];
    } catch {
      spots = [];
    }
    if (spots.filter((s) => Number(s.lat)).length < todo.length / 2) {
      source = 'estimate';
      const { data } = await llmJson<{ spots: Spot[] }>([
        { role: 'system', content: 'Reply with JSON only: {"spots":[{"i":0,"place":"","lat":0,"lng":0}]}' },
        { role: 'user', content: ask },
      ]);
      spots = data.spots ?? [];
    }

    const done = new Set<string>();
    await Promise.all(
      spots.map(async (s) => {
        const f = todo[Number(s.i)];
        const lat = Number(s.lat), lng = Number(s.lng);
        if (!f || !Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180 || (!lat && !lng)) return;
        const { error } = await db.from('favors').update({ place: String(s.place ?? '').slice(0, 80), lat, lng }).eq('id', f.id);
        if (!error) { located++; done.add(f.id); }
      }),
    );
    todo = todo.filter((f) => !done.has(f.id));
    }
    return json({ located, source } satisfies LocateResponse);
  }),
);
