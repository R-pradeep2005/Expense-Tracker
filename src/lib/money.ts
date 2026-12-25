/** Amounts are integer paise everywhere, so totals never pick up float errors. */

export function parseRupees(text: string): number | null {
  const match = /^(\d{1,9})(?:\.(\d{0,2}))?$/.exec(text.trim().replace(/,/g, ''));
  if (!match) return null;
  return Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
}

/** 453600 -> "4536.00", the format UPI expects for `am`. */
export function toPlainRupees(paise: number): string {
  return `${Math.floor(paise / 100)}.${String(paise % 100).padStart(2, '0')}`;
}

/** 12345600 -> "1,23,456.00" (Indian digit grouping). */
export function formatAmount(paise: number): string {
  const [whole, fraction] = toPlainRupees(Math.abs(paise)).split('.');
  const grouped = whole.replace(/(\d)(?=(\d\d)+\d$)/g, '$1,');
  return `${paise < 0 ? '-' : ''}${grouped}.${fraction}`;
}

export const formatRupees = (paise: number) => `₹ ${formatAmount(paise)}`;
