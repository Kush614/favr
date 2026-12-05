// Live check of the deployed Edge Functions, called the same way the app calls them.
// Optional: node scripts/e2e-ai.mjs path/to/recording.m4a  (tests voice too)
import { readFileSync } from 'node:fs';
import { must, newUser } from './env.mjs';

const ok = (m, x = '') => console.log('✓', m, x);
const call = async (u, name, body) => {
  const t = Date.now();
  const { data, error } = await u.sb.functions.invoke(name, { body });
  if (error) {
    let msg = error.message;
    try { msg = (await error.context.json()).error ?? msg; } catch {}
    throw new Error(`${name}: ${msg}`);
  }
  return { data, ms: Date.now() - t };
};

const kush = await newUser('Kush', '🦩');
const sam = await newUser('Sam', '🍓');
const g = must(await kush.sb.rpc('create_group', { group_name: 'AI check' }), 'group');
must(await sam.sb.rpc('join_group', { code: g.invite_code }), 'join');

const p = await call(kush, 'parse-favor', { group_id: g.id, text: 'I drove Sam to the airport this morning' });
if (p.data.doer_id !== kush.id || p.data.receiver_id !== sam.id) throw new Error(`parse wrong: ${JSON.stringify(p.data)}`);
ok(`parse-favor (text, ${p.ms}ms, ${p.data.source}):`, p.data.description);

const audioPath = process.argv[2];
if (audioPath) {
  const a = await call(kush, 'parse-favor', { group_id: g.id, audio_base64: readFileSync(audioPath).toString('base64'), mime: 'audio/m4a' });
  if (a.data.doer_id !== kush.id || a.data.receiver_id !== sam.id) throw new Error(`audio parse wrong: ${JSON.stringify(a.data)}`);
  ok(`parse-favor (voice, ${a.ms}ms): heard "${a.data.transcript}" ->`, a.data.description);
}

const v = await call(kush, 'value-favor', { description: p.data.description, city: 'San Francisco, CA' });
if (!(v.data.value_favrs > 0)) throw new Error(`no value: ${JSON.stringify(v.data)}`);
ok(`value-favor (${v.ms}ms, ${v.data.source}): ${v.data.value_favrs} favrs -`, `${v.data.reason} ${v.data.source_url ?? ''}`);

const f = must(await kush.sb.from('favors').insert({
  group_id: g.id, doer_id: kush.id, receiver_id: sam.id, description: p.data.description,
  value_favrs: v.data.value_favrs, value_reason: v.data.reason, value_source_url: v.data.source_url,
}).select().single(), 'insert');
must(await sam.sb.rpc('respond_favor', { favor_id: f.id, accept: true }), 'confirm');
const c = await call(sam, 'favor-card', { favor_id: f.id });
if (!c.data.url) throw new Error(`no card: ${JSON.stringify(c.data)}`);
const saved = must(await kush.sb.from('favors').select('card_image_url').eq('id', f.id).single(), 'reread');
if (saved.card_image_url !== c.data.url) throw new Error('card URL not saved on favor');
ok(`favor-card (${c.ms}ms, ${c.data.source}):`, c.data.url);

const outsider = await newUser('Cy', '🐙');
const denied = await outsider.sb.functions.invoke('parse-favor', { body: { group_id: g.id, text: 'hi' } });
if (!denied.error) throw new Error('outsider was allowed to use parse-favor');
ok('outsider refused by parse-favor');

if (process.env.BOAT === '1') {
  const s = await call(kush, 'settle-agent', { action: 'start', amount: 25, city: 'San Francisco, CA', to_name: 'Sam' });
  ok(`settle-agent start (${s.ms}ms):`, JSON.stringify(s.data));
}
console.log('AI_E2E_OK');
process.exit(0);
