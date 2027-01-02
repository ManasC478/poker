import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

function roundToTwo(num: number) {
  // Shifts the decimal to look at the thousandths place safely
  return Number(Math.round(num + 'e2') + 'e-2');
}

export function settleUp(balances: { playerId: number, playerName: string, net: number }[]) {
  // If the books don't balance (cash-outs ≠ buy-ins), split the offset
  // equally across every player instead of dumping it on one side: each
  // net moves by offset / player count, so winners give back a share and
  // losers absorb a share. E.g. a $4.75 overage with 4 players moves
  // everyone down $1.19; cash-outs coming up short moves everyone up.
  // (Replaces the earlier proportional-to-winnings absorption, Jan 2027.)
  const offset = Math.round(balances.reduce((s, b) => s + b.net, 0) * 100) / 100;
  let adjusted = balances;
  if (Math.abs(offset) >= 0.01 && balances.length > 0) {
    const share = offset / balances.length;
    const shifted = new Map(balances.map(b => [b.playerId, roundToTwo(b.net - share)]));
    // Rounding to cents can leave a penny or two; settle it on the
    // largest balance so the books close exactly.
    const residual = Math.round(shifted.size
      ? [...shifted.values()].reduce((s, n) => s + n, 0) * 100
      : 0) / 100;
    if (residual !== 0) {
      const largest = balances.reduce((a, b) => Math.abs(b.net) > Math.abs(a.net) ? b : a);
      shifted.set(largest.playerId, roundToTwo((shifted.get(largest.playerId) ?? largest.net) - residual));
    }
    adjusted = balances.map(b => ({ ...b, net: shifted.get(b.playerId) ?? b.net }));
  }
  const creditors = adjusted
    .filter(b => b.net > 0)
    .map(b => ({ ...b, remaining: b.net }))
    .sort((a, b) => a.remaining - b.remaining);

  const debtors = adjusted
    .filter(b => b.net < 0)
    .map(b => ({ ...b, remaining: -b.net }))
    .sort((a, b) => a.remaining - b.remaining);

  const transactions = [];
  let i = 0, j = 0;

  while (i < creditors.length && j < debtors.length) {
    const creditor = creditors[i];
    const debtor = debtors[j];
    const amount = Math.min(creditor.remaining, debtor.remaining);

    transactions.push({
      from: debtor.playerName,
      to: creditor.playerName,
      amount: roundToTwo(amount),
    });

    creditor.remaining -= amount;
    debtor.remaining -= amount;

    if (creditor.remaining === 0) i++;
    if (debtor.remaining === 0) j++;
  }

  return transactions;
}

