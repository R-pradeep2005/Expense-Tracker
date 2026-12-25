import * as SQLite from 'expo-sqlite';
import { useEffect, useState, useSyncExternalStore } from 'react';

export type Kind = 'expense' | 'income';
/** `pending`: handed to a payment app, but nobody has confirmed it was paid. */
export type Status = 'paid' | 'pending';

export type Category = {
  id: number;
  name: string;
  emoji: string;
  color: string;
  kind: Kind;
  archived: number;
};

export type NewTransaction = {
  kind: Kind;
  /** Integer paise. */
  amount: number;
  categoryId: number;
  note: string;
  /** Epoch milliseconds. */
  occurredAt: number;
  payee: string | null;
  status: Status;
};

export type Transaction = NewTransaction & { id: number };

const DEFAULT_CATEGORIES: [name: string, emoji: string, color: string, kind: Kind][] = [
  ['Food', '🍜', '#FF6F61', 'expense'],
  ['Snacks & Beverages', '😋', '#FFCF40', 'expense'],
  ['Self Care', '🧘', '#FF9650', 'expense'],
  ['Social Life', '👬', '#5B9BF3', 'expense'],
  ['Transport', '🚖', '#BFE84A', 'expense'],
  ['Household', '🪑', '#C08A5B', 'expense'],
  ['Digital & Internet', '🛜', '#FFEB00', 'expense'],
  ['Shelter', '🛖', '#A9745B', 'expense'],
  ['Debt of thankful action', '🤝', '#3CC6B4', 'expense'],
  ['Exploration & Serenity', '🌍', '#45B36B', 'expense'],
  ['Gift', '🎁', '#EF6FB0', 'expense'],
  ['Education', '📙', '#9B7BEA', 'expense'],
  ['Culture', '🖼️', '#4FC3E8', 'expense'],
  ['Medical', '🏥', '#E5484D', 'expense'],
  ['Other', '📦', '#9AA0A6', 'expense'],
  ['Salary', '💼', '#45B36B', 'income'],
  ['Allowance', '💰', '#5B9BF3', 'income'],
  ['Other', '📦', '#9AA0A6', 'income'],
];

async function open() {
  const db = await SQLite.openDatabaseAsync('expenses.db');
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  if ((row?.user_version ?? 0) < 1) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(`
        CREATE TABLE categories (
          id INTEGER PRIMARY KEY,
          name TEXT NOT NULL,
          emoji TEXT NOT NULL,
          color TEXT NOT NULL,
          kind TEXT NOT NULL CHECK (kind IN ('expense', 'income')),
          archived INTEGER NOT NULL DEFAULT 0
        );
        CREATE TABLE transactions (
          id INTEGER PRIMARY KEY,
          kind TEXT NOT NULL CHECK (kind IN ('expense', 'income')),
          amount INTEGER NOT NULL CHECK (amount > 0),
          categoryId INTEGER NOT NULL REFERENCES categories(id),
          note TEXT NOT NULL,
          occurredAt INTEGER NOT NULL,
          payee TEXT,
          status TEXT NOT NULL CHECK (status IN ('paid', 'pending'))
        );
        CREATE INDEX transactions_occurredAt ON transactions (occurredAt);
        CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
      `);
      for (const values of DEFAULT_CATEGORIES) {
        await db.runAsync('INSERT INTO categories (name, emoji, color, kind) VALUES (?, ?, ?, ?)', ...values);
      }
      await db.execAsync('PRAGMA user_version = 1');
    });
  }
  return db;
}

let connection: ReturnType<typeof open> | undefined;
function getDb() {
  connection ??= open().catch((error) => {
    connection = undefined; // let the next call retry
    throw error;
  });
  return connection;
}

// Every write bumps `version`, and each useQuery re-reads when it changes.
let version = 0;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

async function write(sql: string, ...params: SQLite.SQLiteBindValue[]) {
  const result = await (await getDb()).runAsync(sql, ...params);
  version++;
  listeners.forEach((listener) => listener());
  return result.lastInsertRowId;
}

/** Runs `read` on mount, when `key` changes and after every write. Undefined while loading. */
export function useQuery<T>(key: string, read: () => Promise<T>): T | undefined {
  const current = useSyncExternalStore(subscribe, () => version, () => version);
  const [result, setResult] = useState<{ key: string; data: T }>();
  const [error, setError] = useState<unknown>();
  useEffect(() => {
    let active = true;
    read().then(
      (data) => active && setResult({ key, data }),
      (e) => active && setError(e),
    );
    return () => {
      active = false;
    };
    // `key` stands in for everything `read` closes over.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, current]);
  if (error) throw error;
  return result?.key === key ? result.data : undefined;
}

export const listTransactions = async (start: number, end: number) =>
  (await getDb()).getAllAsync<Transaction>(
    'SELECT * FROM transactions WHERE occurredAt >= ? AND occurredAt < ? ORDER BY occurredAt DESC, id DESC',
    start,
    end,
  );

export const getTransaction = async (id: number) =>
  (await getDb()).getFirstAsync<Transaction>('SELECT * FROM transactions WHERE id = ?', id);

export const addTransaction = (t: NewTransaction) =>
  write(
    'INSERT INTO transactions (kind, amount, categoryId, note, occurredAt, payee, status) VALUES (?, ?, ?, ?, ?, ?, ?)',
    t.kind, t.amount, t.categoryId, t.note, t.occurredAt, t.payee, t.status,
  );

export const updateTransaction = (id: number, t: NewTransaction) =>
  write(
    'UPDATE transactions SET kind = ?, amount = ?, categoryId = ?, note = ?, occurredAt = ?, payee = ?, status = ? WHERE id = ?',
    t.kind, t.amount, t.categoryId, t.note, t.occurredAt, t.payee, t.status, id,
  );

export const markPaid = (id: number) => write("UPDATE transactions SET status = 'paid' WHERE id = ?", id);

export const deleteTransaction = (id: number) => write('DELETE FROM transactions WHERE id = ?', id);

/** Includes archived ones, which old transactions may still point at. */
export const listCategories = async () =>
  (await getDb()).getAllAsync<Category>('SELECT * FROM categories ORDER BY id');

export const addCategory = (c: Pick<Category, 'name' | 'emoji' | 'color' | 'kind'>) =>
  write('INSERT INTO categories (name, emoji, color, kind) VALUES (?, ?, ?, ?)', c.name, c.emoji, c.color, c.kind);

export const updateCategory = (id: number, c: Pick<Category, 'name' | 'emoji' | 'color'>) =>
  write('UPDATE categories SET name = ?, emoji = ?, color = ? WHERE id = ?', c.name, c.emoji, c.color, id);

/** Hides a category from the picker; its past transactions stay intact. */
export const archiveCategory = (id: number) => write('UPDATE categories SET archived = 1 WHERE id = ?', id);

export const getSetting = async (key: string) =>
  (await (await getDb()).getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', key))?.value ??
  null;

export const setSetting = (key: string, value: string) =>
  write('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', key, value);

export const useCategories = () => useQuery('categories', listCategories);
export const usePaymentAppSetting = () => useQuery('paymentApp', () => getSetting('paymentApp'));
