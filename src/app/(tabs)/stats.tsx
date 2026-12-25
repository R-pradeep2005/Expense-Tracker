import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { PieChart } from '@/components/pie-chart';
import { BottomSheet, Empty, OptionRow, PeriodHeader, Tabs } from '@/components/ui';
import { periodRange, type Period } from '@/lib/dates';
import { listTransactions, useCategories, useQuery, type Kind } from '@/lib/db';
import { formatRupees } from '@/lib/money';
import { byCategory, totals } from '@/lib/summary';
import { colors } from '@/theme';

const PERIODS: { value: Period; label: string }[] = [
  { value: 'month', label: 'Monthly' },
  { value: 'year', label: 'Yearly' },
];

export default function StatsScreen() {
  const [date, setDate] = useState(() => new Date());
  const [period, setPeriod] = useState<Period>('month');
  const [kind, setKind] = useState<Kind>('expense');
  const [choosing, setChoosing] = useState(false);

  const { start, end } = periodRange(date, period);
  const items = useQuery(`${start}-${end}`, () => listTransactions(start, end));
  const categories = useCategories();
  const sum = totals(items ?? []);
  const slices = byCategory(items ?? [], categories ?? [], kind);

  return (
    <View style={{ flex: 1 }}>
      <PeriodHeader date={date} period={period} onChange={setDate}>
        <Pressable onPress={() => setChoosing(true)} style={styles.period} accessibilityRole="button">
          <Text style={styles.periodText}>{PERIODS.find((p) => p.value === period)!.label}</Text>
          <Ionicons name="chevron-down" size={14} color={colors.text} />
        </Pressable>
      </PeriodHeader>
      <Tabs
        value={kind}
        onChange={setKind}
        options={[
          { value: 'income', label: kind === 'income' ? `Income  ${formatRupees(sum.income)}` : 'Income' },
          { value: 'expense', label: kind === 'expense' ? `Expenses  ${formatRupees(sum.expense)}` : 'Expenses' },
        ]}
      />
      <ScrollView>
        {items && slices.length === 0 && <Empty text={`No ${kind === 'income' ? 'income' : 'expenses'} in this period.`} />}
        {slices.length > 0 && (
          <>
            <View style={styles.chart}><PieChart slices={slices} /></View>
            {slices.map(({ category, amount, share }) => (
              <View key={category.id} style={styles.row}>
                <View style={[styles.share, { backgroundColor: category.color }]}>
                  <Text style={styles.shareText}>{Math.round(share * 100)}%</Text>
                </View>
                <Text style={styles.name} numberOfLines={1}>{category.emoji} {category.name}</Text>
                <Text style={styles.amount}>{formatRupees(amount)}</Text>
              </View>
            ))}
          </>
        )}
      </ScrollView>
      <BottomSheet visible={choosing} title="Show" onClose={() => setChoosing(false)}>
        {PERIODS.map(({ value, label }) => (
          <OptionRow
            key={value}
            title={label}
            selected={value === period}
            onPress={() => {
              setPeriod(value);
              setChoosing(false);
            }}
          />
        ))}
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  period: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: colors.muted, borderRadius: 9, paddingHorizontal: 12, paddingVertical: 8, marginRight: 8 },
  periodText: { color: colors.text, fontSize: 16 },
  chart: { paddingVertical: 24, paddingHorizontal: 8, borderBottomWidth: 10, borderColor: colors.sunken },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, gap: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  share: { width: 46, height: 28, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  shareText: { color: '#26282E', fontSize: 14, fontWeight: '500' },
  name: { flex: 1, color: colors.text, fontSize: 16 },
  amount: { color: colors.text, fontSize: 16 },
});
