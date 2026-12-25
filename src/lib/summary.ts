import type { Category, Kind, Transaction } from './db';

export function totals(items: Transaction[]) {
  let income = 0;
  let expense = 0;
  for (const t of items) {
    if (t.kind === 'income') income += t.amount;
    else expense += t.amount;
  }
  return { income, expense, net: income - expense };
}

export function groupBy<K>(items: Transaction[], key: (date: Date) => K): Map<K, Transaction[]> {
  const groups = new Map<K, Transaction[]>();
  for (const t of items) {
    const k = key(new Date(t.occurredAt));
    const group = groups.get(k);
    if (group) group.push(t);
    else groups.set(k, [t]);
  }
  return groups;
}

export type Slice = { category: Category; amount: number; share: number };

export function byCategory(items: Transaction[], categories: Category[], kind: Kind): Slice[] {
  const sums = new Map<number, number>();
  let total = 0;
  for (const t of items) {
    if (t.kind !== kind) continue;
    sums.set(t.categoryId, (sums.get(t.categoryId) ?? 0) + t.amount);
    total += t.amount;
  }
  return categories
    .filter((c) => sums.has(c.id))
    .map((category) => {
      const amount = sums.get(category.id)!;
      return { category, amount, share: amount / total };
    })
    .sort((a, b) => b.amount - a.amount);
}
