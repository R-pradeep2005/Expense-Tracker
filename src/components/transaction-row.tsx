import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Category, Transaction } from '@/lib/db';
import { formatRupees } from '@/lib/money';
import { colors } from '@/theme';

export function TransactionRow({ item, category }: { item: Transaction; category?: Category }) {
  const pending = item.status === 'pending';
  const detail = pending ? 'Payment not confirmed' : item.payee;
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/expense', params: { id: item.id } })}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.panel }]}
      accessibilityRole="button"
    >
      <Text style={styles.category} numberOfLines={1}>{category?.emoji} {category?.name}</Text>
      <View style={styles.middle}>
        <Text style={styles.note} numberOfLines={1}>{item.note || category?.name}</Text>
        {detail && <Text style={[styles.detail, pending && { color: '#FFCF40' }]} numberOfLines={1}>{detail}</Text>}
      </View>
      <Text style={[styles.amount, { color: item.kind === 'income' ? colors.income : colors.accent }]}>
        {formatRupees(item.amount)}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, minHeight: 58, paddingVertical: 8, gap: 8 },
  category: { width: 92, color: colors.muted, fontSize: 14 },
  middle: { flex: 1 },
  note: { color: colors.text, fontSize: 16 },
  detail: { color: colors.muted, fontSize: 13, marginTop: 2 },
  amount: { fontSize: 16 },
});
