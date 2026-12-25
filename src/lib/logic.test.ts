import assert from 'node:assert/strict';
import { test } from 'node:test';

import { calendarWeeks, periodRange, shiftPeriod } from './dates';
import { formatAmount, parseRupees, toPlainRupees } from './money';
import { byCategory, totals } from './summary';
import { buildPayUrl, parseUpiQr, readOutcome } from './upi';

const tlv = (tag: string, value: string) => tag + String(value.length).padStart(2, '0') + value;

test('money parses to exact paise and rejects junk', () => {
  assert.equal(parseRupees('200'), 20000);
  assert.equal(parseRupees('0.1'), 10);
  assert.equal(parseRupees('1,234.56'), 123456);
  assert.equal(parseRupees('19.99'), 1999);
  for (const bad of ['', '.', '-5', '1.234', 'abc', '1e5']) assert.equal(parseRupees(bad), null, bad);
});

test('money uses Indian grouping', () => {
  assert.equal(formatAmount(453600), '4,536.00');
  assert.equal(formatAmount(12345605), '1,23,456.05');
  assert.equal(formatAmount(1234567800), '1,23,45,678.00');
  assert.equal(formatAmount(-909400), '-9,094.00');
  assert.equal(formatAmount(5), '0.05');
  assert.equal(toPlainRupees(20050), '200.50');
});

test('personal QR gets the amount added', () => {
  const payee = parseUpiQr('upi://pay?pa=ravi.k@okaxis&pn=Ravi%20Kumar&aid=uGICAg')!;
  assert.equal(payee.name, 'Ravi Kumar');
  assert.equal(payee.amountPaise, null);
  assert.equal(
    buildPayUrl(payee, 20000, 'gpay'),
    'tez://upi/pay?pa=ravi.k@okaxis&pn=Ravi%20Kumar&aid=uGICAg&am=200.00&cu=INR',
  );
});

test('merchant fields reach the payment app byte for byte', () => {
  const payee = parseUpiQr('UPI://PAY?pa=shop@ybl&pn=A+B%26Co&mc=5411&tr=X%2F1&am=50&cu=INR&sign=MEUCIQ%3D%3D')!;
  assert.equal(payee.name, 'A B&Co');
  assert.equal(payee.amountPaise, 5000);
  const url = buildPayUrl(payee, 5000, 'phonepe');
  assert.ok(url.startsWith('phonepe://pay?'));
  for (const part of ['pn=A+B%26Co', 'mc=5411', 'tr=X%2F1', 'sign=MEUCIQ%3D%3D']) assert.ok(url.includes(part), part);
  assert.equal(url.match(/[?&]am=/g)!.length, 1);
  assert.equal(url.match(/[?&]cu=/g)!.length, 1);
});

test('crafted QR codes cannot swap the payee or drop the amount', () => {
  const twice = parseUpiQr('upi://pay?pa=good@upi&pa=evil@upi&PA=evil@upi')!;
  assert.equal(twice.vpa, 'good@upi');
  assert.ok(!buildPayUrl(twice, 100, 'any').includes('evil'));
  const hash = buildPayUrl(parseUpiQr('upi://pay?pa=a@upi&pn=x#y')!, 100, 'any');
  assert.equal(new URL(hash).searchParams.get('am'), '1.00');
});

test('codes that are not UPI payments are rejected', () => {
  for (const bad of [
    'https://example.com?pa=a@upi', 'upi://mandate?pa=a@upi', 'upi://pay?pn=NoAddress', 'upi://pay?pa=notavpa',
    'upi://pay?pa=a@upi&cu=USD', '000201', '0002010102', '',
  ]) assert.equal(parseUpiQr(bad), null, bad);
});

test('Bharat QR shop codes are understood', () => {
  const qr =
    tlv('00', '01') + tlv('01', '11') +
    tlv('26', tlv('00', 'A000000524') + tlv('01', 'store@hdfcbank')) +
    tlv('27', tlv('00', 'A000000524') + tlv('01', 'REF123')) +
    tlv('52', '5411') + tlv('53', '356') + tlv('58', 'IN') + tlv('59', 'SRI STORES') + tlv('63', 'ABCD');
  const payee = parseUpiQr(qr)!;
  assert.equal(payee.vpa, 'store@hdfcbank');
  assert.equal(payee.name, 'SRI STORES');
  assert.equal(
    buildPayUrl(payee, 1550, 'paytm'),
    'paytmmp://pay?pa=store@hdfcbank&pn=SRI%20STORES&mc=5411&tr=REF123&am=15.50&cu=INR',
  );
});

test('UPI replies are only trusted when explicit', () => {
  assert.equal(readOutcome({ response: 'txnId=1&responseCode=00&Status=SUCCESS&txnRef=2' }), 'success');
  assert.equal(readOutcome({ Status: 'FAILURE' }), 'failed');
  assert.equal(readOutcome({ response: 'Status=SUBMITTED' }), 'unknown');
  assert.equal(readOutcome({ response: '' }), 'unknown');
  assert.equal(readOutcome(undefined), 'unknown');
});

test('month stepping and ranges', () => {
  assert.equal(shiftPeriod(new Date(2026, 0, 31), 'month', 1).getMonth(), 1);
  assert.equal(shiftPeriod(new Date(2026, 11, 25), 'month', 1).getFullYear(), 2027);
  const { start, end } = periodRange(new Date(2026, 11, 31, 23, 59), 'month');
  assert.equal(start, new Date(2026, 11, 1).getTime());
  assert.equal(end, new Date(2027, 0, 1).getTime());
  const weeks = calendarWeeks(new Date(2026, 11, 1));
  assert.deepEqual(weeks[0], [null, null, 1, 2, 3, 4, 5]);
  assert.ok(weeks.every((w) => w.length === 7));
  assert.equal(weeks.flat().filter(Boolean).length, 31);
});

test('category shares match the totals', () => {
  const category = (id: number) => ({ id, name: `c${id}`, emoji: '', color: '', kind: 'expense' as const, archived: 0 });
  const tx = (categoryId: number, amount: number, kind: 'expense' | 'income' = 'expense') =>
    ({ id: 0, kind, amount, categoryId, note: '', occurredAt: 0, payee: null, status: 'paid' as const });
  const items = [tx(1, 453600), tx(2, 336000), tx(3, 119800), tx(9, 500, 'income')];
  assert.deepEqual(totals(items), { income: 500, expense: 909400, net: -908900 });
  const slices = byCategory(items, [3, 2, 1, 4].map(category), 'expense');
  assert.deepEqual(slices.map((s) => s.category.id), [1, 2, 3]);
  assert.equal((slices[0].share * 100).toFixed(1), '49.9');
  assert.ok(Math.abs(slices.reduce((sum, s) => sum + s.share, 0) - 1) < 1e-9);
});
