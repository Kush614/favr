import type { Favor, Settlement } from './types';

/**
 * Net favrs per member. Positive = the group owes them; negative = they owe.
 * Confirmed favors only: the doer gains the value, the receiver loses it.
 * A settlement from A to B pays down A's debt: A gains, B loses.
 */
export function netBalances(memberIds: string[], favors: Favor[], settlements: Settlement[]) {
  const net: Record<string, number> = Object.fromEntries(memberIds.map((id) => [id, 0]));
  for (const f of favors) {
    if (f.status !== 'confirmed') continue;
    net[f.doer_id] = (net[f.doer_id] ?? 0) + f.value_favrs;
    net[f.receiver_id] = (net[f.receiver_id] ?? 0) - f.value_favrs;
  }
  for (const s of settlements) {
    net[s.from_id] = (net[s.from_id] ?? 0) + s.amount_favrs;
    net[s.to_id] = (net[s.to_id] ?? 0) - s.amount_favrs;
  }
  return net;
}

export type Transfer = { from: string; to: string; amount: number };

/** Fewest transfers: repeatedly match the largest debtor with the largest creditor. */
export function simplify(net: Record<string, number>): Transfer[] {
  const creditors = Object.entries(net).filter(([, v]) => v > 0).map(([id, v]) => ({ id, v }));
  const debtors = Object.entries(net).filter(([, v]) => v < 0).map(([id, v]) => ({ id, v: -v }));
  const out: Transfer[] = [];
  while (creditors.length && debtors.length) {
    creditors.sort((a, b) => b.v - a.v);
    debtors.sort((a, b) => b.v - a.v);
    const c = creditors[0];
    const d = debtors[0];
    const amount = Math.min(c.v, d.v);
    out.push({ from: d.id, to: c.id, amount });
    c.v -= amount;
    d.v -= amount;
    if (c.v === 0) creditors.shift();
    if (d.v === 0) debtors.shift();
  }
  return out;
}

/** What `me` owes `other` (positive) or is owed (negative) in the simplified plan. */
export function owedBetween(transfers: Transfer[], me: string, other: string) {
  let n = 0;
  for (const t of transfers) {
    if (t.from === me && t.to === other) n += t.amount;
    if (t.from === other && t.to === me) n -= t.amount;
  }
  return n;
}
