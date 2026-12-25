import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, SectionList, StyleSheet, Text, TextInput, View } from 'react-native';

import { TransactionRow } from '@/components/transaction-row';
import { Empty, IconButton, PeriodHeader, Tabs } from '@/components/ui';
import { calendarWeeks, MONTHS, monthYear, periodRange, WEEKDAYS } from '@/lib/dates';
import { listTransactions, useCategories, useQuery, type Transaction } from '@/lib/db';
import { formatAmount, formatRupees } from '@/lib/money';
import { groupBy, totals } from '@/lib/summary';
import { colors } from '@/theme';

type View_ = 'daily' | 'calendar' | 'monthly';

export default function TransactionsScreen() {
  const [view, setView] = useState<View_>('daily');
  const [date, setDate] = useState(() => new Date());
  const [search, setSearch] = useState<string | null>(null);

  const period = view === 'monthly' ? 'year' : 'month';
  const { start, end } = periodRange(date, period);
  const loaded = useQuery(`${start}-${end}`, () => listTransactions(start, end));
  const categories = useCategories();
  const categoryById = useMemo(() => new Map(categories?.map((c) => [c.id, c])), [categories]);

  const items = useMemo(() => {
    const text = search?.trim().toLowerCase();
    if (!text) return loaded ?? [];
    return (loaded ?? []).filter((t) =>
      [t.note, t.payee, categoryById.get(t.categoryId)?.name].some((s) => s?.toLowerCase().includes(text)),
    );
  }, [loaded, search, categoryById]);
  const sum = totals(items);

  const openMonth = (month: number) => {
    setDate(new Date(date.getFullYear(), month, 1));
    setView('daily');
  };

  return (
    <View style={{ flex: 1 }}>
      <PeriodHeader date={date} period={period} onChange={setDate}>
        <IconButton
          name={search === null ? 'search' : 'close'}
          label={search === null ? 'Search' : 'Close search'}
          onPress={() => setSearch(search === null ? '' : null)}
        />
      </PeriodHeader>
      {search !== null && (
        <TextInput
          value={search}
          onChangeText={setSearch}
          autoFocus
          placeholder="Search notes, payees, categories"
          placeholderTextColor={colors.muted}
          style={styles.search}
        />
      )}
      <Tabs
        value={view}
        onChange={setView}
        options={[
          { value: 'daily', label: 'Daily' },
          { value: 'calendar', label: 'Calendar' },
          { value: 'monthly', label: 'Monthly' },
        ]}
      />
      <View style={styles.summary}>
        <Total label="Income" value={sum.income} color={colors.income} />
        <Total label="Expenses" value={sum.expense} color={colors.accent} />
        <Total label="Total" value={sum.net} color={colors.text} />
      </View>

      {view === 'daily' && <Daily items={items} loading={!loaded} categoryById={categoryById} searching={!!search} />}
      {view === 'calendar' && <Calendar month={date} items={items} />}
      {view === 'monthly' && <Monthly items={items} onSelect={openMonth} />}

      <View style={styles.fabs} pointerEvents="box-none">
        <Pressable
          onPress={() => router.push('/expense')}
          style={[styles.fab, styles.fabSmall]}
          accessibilityRole="button"
          accessibilityLabel="Add without scanning"
        >
          <Ionicons name="add" size={26} color={colors.text} />
        </Pressable>
        <Pressable
          onPress={() => router.push('/scan')}
          style={styles.fab}
          accessibilityRole="button"
          accessibilityLabel="Scan QR to pay"
        >
          <Ionicons name="qr-code-outline" size={28} color={colors.text} />
        </Pressable>
      </View>
    </View>
  );
}

function Total({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <View style={styles.total}>
      <Text style={styles.totalLabel}>{label}</Text>
      <Text style={[styles.totalValue, { color }]} numberOfLines={1} adjustsFontSizeToFit>{formatAmount(value)}</Text>
    </View>
  );
}

function Daily({ items, loading, categoryById, searching }: {
  items: Transaction[];
  loading: boolean;
  categoryById: Map<number, NonNullable<ReturnType<typeof useCategories>>[number]>;
  searching: boolean;
}) {
  const sections = useMemo(
    () => [...groupBy(items, (d) => d.toDateString())].map(([key, data]) => ({ key, data, ...totals(data) })),
    [items],
  );
  return (
    <SectionList
      sections={sections}
      initialNumToRender={20}
      keyExtractor={(t) => String(t.id)}
      contentContainerStyle={{ paddingBottom: 170 }}
      stickySectionHeadersEnabled={false}
      renderItem={({ item }) => <TransactionRow item={item} category={categoryById.get(item.categoryId)} />}
      renderSectionHeader={({ section }) => {
        const day = new Date(section.data[0].occurredAt);
        return (
          <View style={styles.day}>
            <Text style={styles.dayNumber}>{String(day.getDate()).padStart(2, '0')}</Text>
            <Text style={styles.weekday}>{WEEKDAYS[day.getDay()]}</Text>
            <Text style={styles.dayMonth}>{monthYear(day)}</Text>
            <Text style={[styles.dayTotal, { color: colors.income }]}>{formatRupees(section.income)}</Text>
            <Text style={[styles.dayTotal, { color: colors.accent }]}>{formatRupees(section.expense)}</Text>
          </View>
        );
      }}
      renderSectionFooter={() => <View style={styles.gap} />}
      ListEmptyComponent={
        loading ? undefined : <Empty text={searching ? 'Nothing matches your search.' : 'No transactions yet. Scan a QR code to add one.'} />
      }
    />
  );
}

function Calendar({ month, items }: { month: Date; items: Transaction[] }) {
  const byDay = groupBy(items, (d) => d.getDate());
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 170 }}>
      <View style={styles.week}>
        {WEEKDAYS.map((name) => <Text key={name} style={styles.weekName}>{name}</Text>)}
      </View>
      {calendarWeeks(month).map((week, i) => (
        <View key={i} style={styles.week}>
          {week.map((day, j) => {
            const { income, expense } = totals((day && byDay.get(day)) || []);
            return (
              <View key={j} style={styles.cell}>
                <Text style={styles.cellDay}>{day}</Text>
                {income > 0 && <Text style={[styles.cellAmount, { color: colors.income }]} numberOfLines={1} adjustsFontSizeToFit>{formatAmount(income)}</Text>}
                {expense > 0 && <Text style={[styles.cellAmount, { color: colors.accent }]} numberOfLines={1} adjustsFontSizeToFit>{formatAmount(expense)}</Text>}
              </View>
            );
          })}
        </View>
      ))}
    </ScrollView>
  );
}

function Monthly({ items, onSelect }: { items: Transaction[]; onSelect: (month: number) => void }) {
  const byMonth = [...groupBy(items, (d) => d.getMonth())];
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 170 }}>
      {byMonth.length === 0 && <Empty text="No transactions this year." />}
      {byMonth.map(([month, list]) => {
        const { income, expense } = totals(list);
        return (
          <Pressable key={month} style={styles.day} onPress={() => onSelect(month)} accessibilityRole="button">
            <Text style={styles.monthName}>{MONTHS[month]}</Text>
            <Text style={[styles.dayTotal, { color: colors.income }]}>{formatRupees(income)}</Text>
            <Text style={[styles.dayTotal, { color: colors.accent }]}>{formatRupees(expense)}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  search: { color: colors.text, fontSize: 16, backgroundColor: colors.sunken, marginHorizontal: 16, marginBottom: 4, borderRadius: 10, paddingHorizontal: 14, height: 44 },
  summary: { flexDirection: 'row', paddingVertical: 10, borderBottomWidth: 1, borderColor: colors.border },
  total: { flex: 1, alignItems: 'center', paddingHorizontal: 4 },
  totalLabel: { color: colors.text, fontSize: 13 },
  totalValue: { fontSize: 16, marginTop: 2 },
  day: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.border, gap: 6 },
  dayNumber: { color: colors.text, fontSize: 21, fontWeight: '700' },
  weekday: { color: colors.text, fontSize: 12, backgroundColor: colors.badge, borderRadius: 4, paddingHorizontal: 5, paddingVertical: 2, overflow: 'hidden' },
  dayMonth: { color: colors.muted, fontSize: 12 },
  dayTotal: { flex: 1, textAlign: 'right', fontSize: 15 },
  monthName: { color: colors.text, fontSize: 17, width: 60, paddingVertical: 6 },
  gap: { height: 10, backgroundColor: colors.sunken },
  week: { flexDirection: 'row' },
  weekName: { flex: 1, color: colors.muted, fontSize: 12, textAlign: 'center', paddingVertical: 6 },
  cell: { flex: 1, height: 66, padding: 3, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  cellDay: { color: colors.text, fontSize: 12, marginBottom: 4 },
  cellAmount: { fontSize: 10, textAlign: 'right' },
  fabs: { position: 'absolute', right: 18, bottom: 18, alignItems: 'center', gap: 12 },
  fab: { width: 62, height: 62, borderRadius: 31, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', elevation: 6 },
  fabSmall: { width: 48, height: 48, backgroundColor: colors.badge },
});
