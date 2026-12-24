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
  // If the books don't balance (cash-outs ≠ buy-ins), absorb the offset
  // proportionally across the side that's too big instead of dumping it all
  // on the biggest winner. E.g. winners +$35/+$30 with a $10 offset become
  // +$29.62/+$25.38 (each gives back their share of total winnings), so the
  // ranking between winners never flips. Mirror image when cash-outs come
  // up short: losers each pay proportionally less.
  const offset = Math.round(balances.reduce((s, b) => s + b.net, 0) * 100) / 100;
  let adjusted = balances;
  if (Math.abs(offset) >= 0.01) {
    const side = offset > 0
      ? balances.filter(b => b.net > 0)
      : balances.filter(b => b.net < 0);
    const sideTotal = side.reduce((s, b) => s + Math.abs(b.net), 0);
    if (sideTotal > 0) {
      const scale = Math.max(0, (sideTotal - Math.abs(offset)) / sideTotal);
      const scaled = new Map(side.map(b => [b.playerId, roundToTwo(b.net * scale)]));
      // Rounding to cents can leave a penny or two; settle it on the
      // largest balance on the adjusted side so the books close exactly.
      const residual = Math.round((offset - balances.reduce(
        (s, b) => s + (b.net - (scaled.get(b.playerId) ?? b.net)), 0)) * 100) / 100;
      if (residual !== 0 && side.length > 0) {
        const largest = side.reduce((a, b) => Math.abs(b.net) > Math.abs(a.net) ? b : a);
        scaled.set(largest.playerId, roundToTwo((scaled.get(largest.playerId) ?? largest.net) - residual));
      }
      adjusted = balances.map(b => ({ ...b, net: scaled.get(b.playerId) ?? b.net }));
    }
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

