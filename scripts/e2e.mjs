// End-to-end check against the real project: two users, a group, a live favor, confirm, settle.
import { must, newUser } from './env.mjs';

const ok = (m) => console.log('✓', m);
const a = await newUser('E2E Ana', '🦩');
const b = await newUser('E2E Ben', '🍓');
ok('two anonymous users with profiles');

const g = must(await a.sb.rpc('create_group', { group_name: 'E2E test' }), 'create_group');
ok(`group created, code ${g.invite_code}`);
must(await b.sb.rpc('join_group', { code: g.invite_code.toLowerCase() }), 'join_group');
const roster = must(await a.sb.from('group_members').select('user_id, profiles(display_name)').eq('group_id', g.id), 'roster');
if (roster.length !== 2) throw new Error('roster should have 2');
ok('B joined by code; A sees both members and their names');

// B listens for A's favor in realtime.
const heard = new Promise((resolve, reject) => {
  const t = setTimeout(() => reject(new Error('no realtime event within 10s')), 10000);
  const ch = b.sb
    .channel('e2e')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'favors', filter: `group_id=eq.${g.id}` }, (p) => {
      clearTimeout(t);
      b.sb.removeChannel(ch);
      resolve(p.new);
    })
    .subscribe((s) => s === 'SUBSCRIBED' && (globalThis.__sub = true));
});
for (let i = 0; i < 100 && !globalThis.__sub; i++) await new Promise((r) => setTimeout(r, 100));
// The server needs a moment after SUBSCRIBED before it routes changes to us.
await new Promise((r) => setTimeout(r, 2000));

const f = must(
  await a.sb.from('favors').insert({ group_id: g.id, doer_id: a.id, receiver_id: b.id, description: 'Drove Ben to the airport', value_favrs: 40 }).select().single(),
  'insert favor',
);
const live = await heard;
if (live.id !== f.id) throw new Error('realtime delivered the wrong row');
ok('A logged a favor; B received it live');

const selfConfirm = await a.sb.rpc('respond_favor', { favor_id: f.id, accept: true });
if (!selfConfirm.error) throw new Error('doer must not confirm');
ok('doer cannot confirm their own favor');
must(await b.sb.rpc('respond_favor', { favor_id: f.id, accept: true }), 'confirm');
ok('receiver confirmed');

must(await b.sb.from('settlements').insert({ group_id: g.id, from_id: b.id, to_id: a.id, amount_favrs: 15, method: 'cash' }), 'settle');
must(await a.sb.from('requests').insert({ group_id: g.id, text: 'Water my plants Sat' }), 'request');
const r = must(await a.sb.from('requests').select('id').eq('group_id', g.id).single(), 'request read');
must(await b.sb.rpc('claim_request', { request_id: r.id }), 'claim');
ok('settlement, request and claim work');

const outsider = await newUser('E2E Cy', '🐙');
const peek = must(await outsider.sb.from('favors').select('id').eq('group_id', g.id), 'outsider read');
if (peek.length) throw new Error('outsider can see favors!');
ok('outsider sees nothing');
console.log('E2E_OK');
process.exit(0);
