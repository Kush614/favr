// parse-favor: audio or text -> { doer_id, receiver_id, description } matched to group members.
// OpenAI transcribes audio; the extraction LLM call goes through TrustedRouter (see llmJson).
import { caller, env, fetchT, handler, HttpError, json, llmJson, type Privacy } from '../_shared/util.ts';

type Member = { id: string; name: string };
export type ParseFavorResponse = {
  transcript: string;
  doer_id: string | null;
  receiver_id: string | null;
  description: string;
  source: 'ai' | 'fallback';
  /** Only for photos: a value read from the picture (e.g. a receipt total). */
  value_usd?: number | null;
  value_reason?: string;
  privacy?: Privacy;
};

async function transcribe(b64: string, mime: string) {
  const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  const ext = mime.includes('wav') ? 'wav' : mime.includes('webm') ? 'webm' : 'm4a';
  const form = new FormData();
  form.append('model', env('OPENAI_TRANSCRIBE_MODEL') || 'gpt-4o-mini-transcribe');
  form.append('file', new Blob([bytes], { type: mime || 'audio/m4a' }), `favor.${ext}`);
  const res = await fetchT(
    'https://api.openai.com/v1/audio/transcriptions',
    { method: 'POST', headers: { Authorization: `Bearer ${env('OPENAI_API_KEY')}` }, body: form },
    25000,
  );
  if (!res.ok) throw new HttpError(502, `Transcription failed (${res.status})`);
  return ((await res.json()).text as string).trim();
}

/** No-AI fallback: "I ..." means me as doer; the first other member named is the receiver. */
function heuristic(text: string, members: Member[], me: string): Omit<ParseFavorResponse, 'transcript' | 'source'> {
  const lower = text.toLowerCase();
  const named = members.find((m) => m.id !== me && lower.includes(m.name.toLowerCase()));
  const selfFirst = /^(i|i've|i'd)\b/i.test(text.trim());
  let description = text.trim().replace(/[.!]+$/, '');
  if (named) description = description.replace(new RegExp(`\\b${named.name}\\b`, 'i'), '').replace(/\s{2,}/g, ' ');
  description = description.replace(/^i\s+/i, '');
  description = description.charAt(0).toUpperCase() + description.slice(1);
  if (!named) return { doer_id: me, receiver_id: null, description };
  return selfFirst || !lower.startsWith(named.name.toLowerCase())
    ? { doer_id: me, receiver_id: named.id, description }
    : { doer_id: named.id, receiver_id: me, description };
}

/** Photo -> favor with OpenAI vision. Reads receipts, tickets, or the scene itself. */
async function fromPhoto(b64: string, mime: string, members: Member[], userId: string): Promise<ParseFavorResponse> {
  const me = members.find((m) => m.id === userId);
  const res = await fetchT(
    'https://api.openai.com/v1/chat/completions',
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${env('OPENAI_API_KEY')}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: env('OPENAI_VISION_MODEL') || 'gpt-5.4-mini',
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content:
              `You log favors between friends from a photo (a receipt, ticket, screenshot, or the scene itself). ` +
              `Group members: ${JSON.stringify(members)}. The person sending the photo is ${me?.name} (id ${userId}). ` +
              'If a member name appears (for example on a receipt), use it; otherwise assume the sender did the favor. ' +
              'Reply with JSON only: {"doer_id": id or null, "receiver_id": id or null, "description": short past-tense ' +
              'phrase without names, max 60 chars, "value_usd": number read from the photo (e.g. receipt total) or null, ' +
              '"reason": one short sentence on where the value comes from}.',
          },
          {
            role: 'user',
            content: [
              { type: 'text', text: 'What favor does this photo show?' },
              { type: 'image_url', image_url: { url: `data:${mime};base64,${b64}` } },
            ],
          },
        ],
      }),
    },
    30000,
  );
  if (!res.ok) throw new HttpError(502, `Couldn't read the photo (${res.status})`);
  const text: string = (await res.json()).choices?.[0]?.message?.content ?? '';
  const data = JSON.parse(text.match(/\{[\s\S]*\}/)?.[0] ?? '{}');
  const ids = new Set(members.map((m) => m.id));
  const out: ParseFavorResponse = {
    transcript: '',
    doer_id: ids.has(data.doer_id) ? data.doer_id : null,
    receiver_id: ids.has(data.receiver_id) ? data.receiver_id : null,
    description: String(data.description ?? '').slice(0, 200),
    source: 'ai',
    value_usd: Number(data.value_usd) > 0 ? Number(data.value_usd) : null,
    value_reason: String(data.reason ?? '').slice(0, 200),
  };
  if (out.doer_id && out.doer_id === out.receiver_id) out.receiver_id = null;
  if (!out.description) throw new HttpError(422, "Couldn't find a favor in that photo");
  return out;
}

Deno.serve(
  handler(async (req) => {
    const { sb, userId } = await caller(req);
    const { group_id, text, audio_base64, mime, image_base64, image_mime } = await req.json();
    if (!group_id) throw new HttpError(400, 'group_id required');

    const { data: rows, error } = await sb
      .from('group_members')
      .select('user_id, profiles(display_name)')
      .eq('group_id', group_id);
    if (error) throw new HttpError(400, error.message);
    if (!rows?.some((r) => r.user_id === userId)) throw new HttpError(403, 'Not a member of this group');
    // deno-lint-ignore no-explicit-any
    const members: Member[] = rows.map((r: any) => ({ id: r.user_id, name: r.profiles?.display_name ?? '' }));

    if (image_base64) return json(await fromPhoto(image_base64, image_mime ?? 'image/jpeg', members, userId));

    const transcript = audio_base64 ? await transcribe(audio_base64, mime ?? 'audio/m4a') : String(text ?? '').trim();
    if (!transcript) throw new HttpError(400, 'Say or type what happened');

    const ids = new Set(members.map((m) => m.id));
    try {
      const me = members.find((m) => m.id === userId);
      const { data, privacy } = await llmJson<{ doer_id: string | null; receiver_id: string | null; description: string }>([
        {
          role: 'system',
          content:
            `Extract one favor from the user's sentence. Group members: ${JSON.stringify(members)}. ` +
            `The speaker is ${me?.name} (id ${userId}); "I", "me", "my" mean the speaker. ` +
            'Match names loosely (nicknames, typos). Reply with JSON only: ' +
            '{"doer_id": member id or null, "receiver_id": member id or null, "description": short past-tense phrase ' +
            'describing the act without naming people, max 60 chars, e.g. "Drove to the airport"}.',
        },
        { role: 'user', content: transcript },
      ]);
      const out: ParseFavorResponse = {
        transcript,
        doer_id: data.doer_id && ids.has(data.doer_id) ? data.doer_id : null,
        receiver_id: data.receiver_id && ids.has(data.receiver_id) ? data.receiver_id : null,
        description: String(data.description ?? transcript).slice(0, 200),
        source: 'ai',
        privacy,
      };
      if (out.doer_id && out.doer_id === out.receiver_id) out.receiver_id = null;
      return json(out);
    } catch (e) {
      console.error('extraction fell back', e);
      return json({ transcript, ...heuristic(transcript, members, userId), source: 'fallback' } satisfies ParseFavorResponse);
    }
  }),
);
