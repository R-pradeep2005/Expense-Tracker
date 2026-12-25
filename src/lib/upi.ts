import { parseRupees, toPlainRupees } from './money';

export type UpiPayee = {
  vpa: string;
  name: string;
  /** Set when the QR itself fixes the amount. */
  amountPaise: number | null;
  /**
   * Every field from the QR with its value still encoded. Merchant fields such as
   * `tr`, `mc` and `sign` must reach the payment app unchanged or it may refuse to pay.
   */
  params: [key: string, encodedValue: string][];
};

export type PaymentAppId = 'gpay' | 'phonepe' | 'paytm' | 'any';

export const PAYMENT_APPS: { id: PaymentAppId; name: string; hint: string; base: string }[] = [
  { id: 'gpay', name: 'Google Pay', hint: 'Opens GPay directly', base: 'tez://upi/pay' },
  { id: 'phonepe', name: 'PhonePe', hint: 'Opens PhonePe directly', base: 'phonepe://pay' },
  { id: 'paytm', name: 'Paytm', hint: 'Opens Paytm directly', base: 'paytmmp://pay' },
  { id: 'any', name: 'Ask every time', hint: 'Pick from the UPI apps on your phone', base: 'upi://pay' },
];

export const paymentApp = (id: string | null | undefined) =>
  PAYMENT_APPS.find((app) => app.id === id) ?? PAYMENT_APPS[0];

const VPA = /^[a-z0-9._-]+@[a-z0-9.-]+$/i;
const RUPAY_ID = 'A000000524';

function decode(value: string): string {
  try {
    return decodeURIComponent(value.replace(/\+/g, ' '));
  } catch {
    return value;
  }
}

function toPayee(params: UpiPayee['params']): UpiPayee | null {
  const get = (key: string) => decode(params.find(([k]) => k === key)?.[1] ?? '').trim();
  const vpa = get('pa');
  if (!VPA.test(vpa)) return null;
  const currency = get('cu');
  if (currency && currency.toUpperCase() !== 'INR') return null;
  return { vpa, name: get('pn') || vpa, amountPaise: parseRupees(get('am')) || null, params };
}

function parseLink(raw: string): UpiPayee | null {
  const query = /^upi:\/\/pay\/?\?(.+)$/is.exec(raw)?.[1];
  if (!query) return null;
  const seen = new Set<string>();
  const params: UpiPayee['params'] = [];
  for (const part of query.split('&')) {
    const eq = part.indexOf('=');
    if (eq < 1) continue;
    const key = part.slice(0, eq).toLowerCase();
    // Keep only the first of a repeated field: otherwise a crafted QR could show
    // one payee here and send the payment app another.
    if (seen.has(key)) continue;
    seen.add(key);
    // A raw '#' would cut off everything after it, including the amount.
    params.push([key, part.slice(eq + 1).replace(/#/g, '%23').replace(/\s/g, '%20')]);
  }
  return toPayee(params);
}

/** EMV data is a run of 2-digit tag, 2-digit length, value. */
function readTlv(data: string): Map<string, string> | null {
  const fields = new Map<string, string>();
  let i = 0;
  while (i < data.length) {
    const header = /^(\d\d)(\d\d)$/.exec(data.slice(i, i + 4));
    if (!header) return null;
    const end = i + 4 + Number(header[2]);
    if (end > data.length) return null;
    fields.set(header[1], data.slice(i + 4, end));
    i = end;
  }
  return fields;
}

/** Bharat QR: the format on many card-machine and shop-counter codes. */
function parseBharatQr(raw: string): UpiPayee | null {
  if (!raw.startsWith('000201')) return null;
  const root = readTlv(raw);
  const upi = readTlv(root?.get('26') ?? '');
  if (!root || upi?.get('00') !== RUPAY_ID) return null;
  const reference = readTlv(root.get('27') ?? '');
  const fields: [string, string | undefined][] = [
    ['pa', upi.get('01')],
    ['pn', root.get('59')],
    ['mc', root.get('52')],
    ['tr', reference?.get('00') === RUPAY_ID ? reference.get('01') : undefined],
    ['am', root.get('54')],
  ];
  return toPayee(
    fields.flatMap(([k, v]): UpiPayee['params'] => (v ? [[k, encodeURIComponent(v.trim()).replace('%40', '@')]] : [])),
  );
}

export function parseUpiQr(data: string): UpiPayee | null {
  const raw = data.trim();
  return parseLink(raw) ?? parseBharatQr(raw);
}

export function buildPayUrl(payee: UpiPayee, amountPaise: number, app: PaymentAppId): string {
  const params = payee.params.filter(([key]) => key !== 'am' && key !== 'cu');
  params.push(['am', toPlainRupees(amountPaise)], ['cu', 'INR']);
  return `${paymentApp(app).base}?${params.map(([k, v]) => `${k}=${v}`).join('&')}`;
}

export type PaymentOutcome = 'success' | 'failed' | 'unknown';

/** Reads the reply a UPI app hands back. Many apps send nothing, hence "unknown". */
export function readOutcome(extra: Record<string, unknown> | undefined): PaymentOutcome {
  const response = typeof extra?.response === 'string' ? extra.response : '';
  const status = String(
    extra?.Status ?? extra?.status ?? /(?:^|&)status=([^&]*)/i.exec(response)?.[1] ?? '',
  ).toLowerCase();
  if (status === 'success') return 'success';
  if (status === 'failure' || status === 'failed') return 'failed';
  return 'unknown';
}
