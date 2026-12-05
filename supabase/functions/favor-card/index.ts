// favor-card: when a favor is confirmed, Runware draws a pink illustrated IOU card. The image is
// stored in Supabase Storage (bucket "cards") and its URL saved on the favor.
// Fallback: return { url: null } and the app shows its locally rendered pink card.
import { admin, caller, env, fetchT, handler, HttpError, json } from '../_shared/util.ts';

export type FavorCardResponse = { url: string | null; source: 'runware' | 'cached' | 'fallback' };

Deno.serve(
  handler(async (req) => {
    const { sb } = await caller(req);
    const { favor_id } = await req.json();
    // Reading through the caller's client enforces group membership via RLS.
    const { data: favor, error } = await sb.from('favors').select('*').eq('id', favor_id).maybeSingle();
    if (error || !favor) throw new HttpError(404, 'Favor not found');
    if (favor.status !== 'confirmed') throw new HttpError(400, 'Cards are made once a favor is confirmed');
    if (favor.card_image_url) return json({ url: favor.card_image_url, source: 'cached' } satisfies FavorCardResponse);

    try {
      const res = await fetchT(
        'https://api.runware.ai/v1',
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${env('RUNWARE_API_KEY')}`, 'Content-Type': 'application/json' },
          body: JSON.stringify([
            {
              taskType: 'imageInference',
              taskUUID: crypto.randomUUID(),
              model: env('RUNWARE_MODEL') || 'bfl:flux@3-image-klein',
              positivePrompt:
                `Cute flat vector illustration for a friendship IOU card showing this favor: ${favor.description}. ` +
                'Big rounded "IOU" banner at the top. Entirely pink palette: hot pink, bubblegum pink, pale pink ' +
                'and deep plum outlines, pink background. Warm, playful, simple shapes, no other text, no green or blue.',
              width: 768,
              height: 1024,
              outputFormat: 'JPG',
            },
          ]),
        },
        45000,
      );
      if (!res.ok) throw new Error(`runware ${res.status}: ${(await res.text()).slice(0, 200)}`);
      const body = await res.json();
      const imageURL: string | undefined = body.data?.[0]?.imageURL;
      if (!imageURL) throw new Error(`runware: ${JSON.stringify(body.errors ?? body).slice(0, 200)}`);

      const img = await fetchT(imageURL, {}, 20000);
      if (!img.ok) throw new Error(`image download ${img.status}`);
      const bytes = new Uint8Array(await img.arrayBuffer());
      const path = `${favor.group_id}/${favor.id}.jpg`;
      const db = admin();
      const up = await db.storage.from('cards').upload(path, bytes, { contentType: 'image/jpeg', upsert: true });
      if (up.error) throw new Error(`storage: ${up.error.message}`);
      const url = db.storage.from('cards').getPublicUrl(path).data.publicUrl;
      const upd = await db.from('favors').update({ card_image_url: url }).eq('id', favor.id);
      if (upd.error) throw new Error(`save url: ${upd.error.message}`);
      return json({ url, source: 'runware' } satisfies FavorCardResponse);
    } catch (e) {
      console.error('favor-card fell back', e);
      return json({ url: null, source: 'fallback' } satisfies FavorCardResponse);
    }
  }),
);
