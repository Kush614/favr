// Seeds a demo group of four friends with a dozen favors, then prints the invite code.
// Uses only the public anon key: each friend is a real anonymous user acting under RLS.
import { must, newUser } from './env.mjs';

const people = [
  ['Sam', '🦩'],
  ['Priya', '🌸'],
  ['Leo', '🐙'],
  ['Maya', '🍓'],
];
const [sam, priya, leo, maya] = await Promise.all(people.map(([n, e]) => newUser(n, e)));
const byName = { Sam: sam, Priya: priya, Leo: leo, Maya: maya };

const g = must(await sam.sb.rpc('create_group', { group_name: 'Flat 4B' }), 'create group');
for (const u of [priya, leo, maya]) must(await u.sb.rpc('join_group', { code: g.invite_code }), `join ${u.name}`);

// [doer, receiver, description, favrs, reason, confirmed?]
const favors = [
  ['Sam', 'Priya', 'Drove Priya to SFO at 5am', 55, 'A rideshare to SFO is about $50–60'],
  ['Priya', 'Leo', 'Dog-sat Biscuit for the weekend', 80, 'Weekend pet-sitting runs $70–90'],
  ['Leo', 'Sam', 'Helped move the couch up 4 floors', 40, 'Two hours of moving help'],
  ['Maya', 'Sam', 'Cooked dinner for the flat', 30, 'Groceries plus an evening of cooking'],
  ['Sam', 'Maya', 'Fixed her bike brakes', 25, 'A shop tune-up is about $25'],
  ['Priya', 'Maya', 'Hosted her parents for two nights', 120, 'Two hotel nights nearby'],
  ['Leo', 'Priya', 'Picked up her parcel from the depot', 10, 'A 30-minute errand'],
  ['Maya', 'Leo', 'Watered the plants all August', 35, 'A month of plant-sitting'],
  ['Sam', 'Leo', 'Lent the car for a road trip', 60, 'A day of car rental'],
  ['Priya', 'Sam', 'Made a birthday cake', 45, 'A custom bakery cake is $40–50'],
  ['Leo', 'Maya', 'Assembled the IKEA wardrobe', 50, 'TaskRabbit rate for flat-pack assembly'],
  ['Maya', 'Priya', 'Covered her shift at the café', 20, '', false],
  ['Sam', 'Priya', 'Airport pickup after the late flight', 50, '', false],
];
for (const [d, r, description, value, reason, confirmed = true] of favors) {
  const doer = byName[d];
  const receiver = byName[r];
  const f = must(
    await doer.sb.from('favors').insert({
      group_id: g.id, doer_id: doer.id, receiver_id: receiver.id, description,
      value_favrs: value, value_reason: reason || null,
    }).select().single(),
    `favor ${description}`,
  );
  if (confirmed) must(await receiver.sb.rpc('respond_favor', { favor_id: f.id, accept: true }), `confirm ${description}`);
}

must(await maya.sb.from('settlements').insert({
  group_id: g.id, from_id: maya.id, to_id: priya.id, amount_favrs: 30, method: 'cash', note: 'Paid in cash',
}), 'settlement');
must(await leo.sb.from('requests').insert({ group_id: g.id, text: 'Can someone feed Biscuit on Saturday?' }), 'request 1');
must(await sam.sb.from('requests').insert({ group_id: g.id, text: 'Need a hand carrying a mattress Sunday' }), 'request 2');

// Expected balances, computed the same way the app does.
const net = Object.fromEntries(Object.keys(byName).map((n) => [n, 0]));
for (const [d, r, , v, , c = true] of favors) if (c) { net[d] += v; net[r] -= v; }
net.Maya += 30; net.Priya -= 30;

console.log(`\nSeeded "${g.name}" with ${favors.length} favors.`);
console.log('Expected net favrs:', net);
console.log(`\nJoin from the app with code:  ${g.invite_code}\n`);
process.exit(0);
