import Ionicons from '@expo/vector-icons/Ionicons';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Alert, Keyboard, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CategorySheet } from '@/components/category-sheet';
import { PaymentAppSheet } from '@/components/payment-app-sheet';
import { Button, IconButton, ScreenTitle } from '@/components/ui';
import { formatDate, formatTime } from '@/lib/dates';
import {
  addTransaction, deleteTransaction, getTransaction, markPaid, updateTransaction, useCategories, usePaymentAppSetting,
  type Kind, type NewTransaction, type Status, type Transaction,
} from '@/lib/db';
import { formatRupees, parseRupees, toPlainRupees } from '@/lib/money';
import { payAndConfirm } from '@/lib/pay';
import { parseUpiQr, paymentApp, type UpiPayee } from '@/lib/upi';
import { colors } from '@/theme';

type Field = 'amount' | 'category' | 'note' | null;

const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

export default function ExpenseScreen() {
  const { qr, id } = useLocalSearchParams<{ qr?: string; id?: string }>();
  const [existing, setExisting] = useState<Transaction | null>(null);

  useEffect(() => {
    if (id) void getTransaction(Number(id)).then((t) => (t ? setExisting(t) : close()));
  }, [id]);

  if (id && !existing) return null;
  return <ExpenseForm existing={existing} payee={qr ? parseUpiQr(qr) : null} />;
}

function ExpenseForm({ existing, payee }: { existing: Transaction | null; payee: UpiPayee | null }) {
  const { bottom } = useSafeAreaInsets();
  const fixedAmount = payee?.amountPaise ?? null;
  const [kind, setKind] = useState<Kind>(existing?.kind ?? 'expense');
  const [date, setDate] = useState(() => new Date(existing?.occurredAt ?? Date.now()));
  const [amountText, setAmountText] = useState(() => {
    const amount = existing?.amount ?? fixedAmount;
    return amount ? toPlainRupees(amount) : '';
  });
  const [categoryId, setCategoryId] = useState(existing?.categoryId ?? null);
  const [note, setNote] = useState(existing?.note ?? '');
  const [status, setStatus] = useState<Status>(existing?.status ?? 'paid');
  const [active, setActive] = useState<Field>(existing ? null : fixedAmount ? 'category' : 'amount');
  const [choosingApp, setChoosingApp] = useState(false);
  const [addingCategory, setAddingCategory] = useState(false);
  const saving = useRef(false);
  const amountInput = useRef<ComponentRef<typeof TextInput>>(null);

  const allCategories = useCategories() ?? [];
  const category = allCategories.find((c) => c.id === categoryId);
  const choices = allCategories.filter((c) => c.kind === kind && !c.archived);
  const app = paymentApp(usePaymentAppSetting());
  const amount = parseRupees(amountText);

  const openCategories = () => {
    Keyboard.dismiss();
    setActive('category');
  };

  const changeKind = (next: Kind) => {
    if (next === kind) return;
    setKind(next);
    setCategoryId(null);
  };

  const pickDate = (mode: 'date' | 'time') => {
    DateTimePickerAndroid.open({ value: date, mode, is24Hour: true, onValueChange: (_, picked) => setDate(picked) });
  };

  /** Returns null, and points at the problem, when the form isn't complete. */
  const read = (nextStatus: Status): NewTransaction | null => {
    if (!amount) {
      Alert.alert('Enter an amount', 'The amount must be more than zero.');
      amountInput.current?.focus();
      return null;
    }
    if (!category) {
      openCategories();
      return null;
    }
    return {
      kind,
      amount,
      categoryId: category.id,
      note: note.trim(),
      occurredAt: date.getTime(),
      payee: existing?.payee ?? payee?.name ?? null,
      status: nextStatus,
    };
  };

  /**
   * Runs one save at a time, so a double tap can't record or pay twice. `action` returns
   * true once it has left this screen, which keeps the buttons dead while it slides away.
   */
  const once = async (action: () => Promise<boolean>) => {
    if (saving.current) return;
    saving.current = true;
    try {
      saving.current = await action();
    } catch {
      saving.current = false;
      Alert.alert("Couldn't save the change", 'Please try again.');
    }
  };

  const finishAndPay = () =>
    once(async () => {
      const transaction = read('pending');
      if (!transaction || !payee) return false;
      const savedId = await addTransaction(transaction);
      router.dismissTo('/');
      void payAndConfirm(savedId, payee, transaction.amount, app.id);
      return true;
    });

  const save = (addAnother: boolean) =>
    once(async () => {
      const transaction = read(status);
      if (!transaction) return false;
      if (existing) await updateTransaction(existing.id, transaction);
      else await addTransaction(transaction);
      if (!addAnother) {
        router.dismissTo('/');
        return true;
      }
      setAmountText('');
      setNote('');
      setCategoryId(null);
      setDate(new Date());
      amountInput.current?.focus();
      return false;
    });

  const confirmPaid = () =>
    void once(async () => {
      await markPaid(existing!.id);
      setStatus('paid');
      return false;
    });

  const confirmDelete = () =>
    Alert.alert('Delete this transaction?', "This can't be undone.", [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => void once(async () => {
          await deleteTransaction(existing!.id);
          close();
          return true;
        }),
      },
    ]);

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      <ScreenTitle title={kind === 'income' ? 'Income' : 'Expense'} onBack={close}>
        {existing && <IconButton name="trash-outline" label="Delete" onPress={confirmDelete} />}
      </ScreenTitle>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16 }}>
        {payee ? (
          <View style={styles.payee}>
            <Ionicons name="checkmark-circle" size={26} color={colors.accent} />
            <View style={{ flex: 1 }}>
              <Text style={styles.payeeName} numberOfLines={1}>Paying {payee.name}</Text>
              <Text style={styles.payeeId} numberOfLines={1}>{payee.vpa}</Text>
            </View>
          </View>
        ) : (
          <View style={styles.kinds}>
            {(['income', 'expense'] as const).map((k) => (
              <Pressable
                key={k}
                onPress={() => changeKind(k)}
                style={[styles.kind, k === kind && { borderColor: k === 'income' ? colors.income : colors.accent, backgroundColor: 'transparent' }]}
                accessibilityRole="radio"
                accessibilityState={{ checked: k === kind }}
              >
                <Text style={[styles.kindText, k === kind && { color: k === 'income' ? colors.income : colors.accent }]}>
                  {k === 'income' ? 'Income' : 'Expense'}
                </Text>
              </Pressable>
            ))}
          </View>
        )}

        <FieldRow label="Date">
          <Pressable onPress={() => pickDate('date')} accessibilityRole="button" accessibilityLabel="Change date">
            <Text style={styles.value}>{formatDate(date)}</Text>
          </Pressable>
          <Pressable onPress={() => pickDate('time')} style={{ marginLeft: 20 }} accessibilityRole="button" accessibilityLabel="Change time">
            <Text style={styles.value}>{formatTime(date)}</Text>
          </Pressable>
        </FieldRow>
        <FieldRow label="Amount" active={active === 'amount'}>
          <Text style={styles.value}>₹ </Text>
          <TextInput
            ref={amountInput}
            value={amountText}
            onChangeText={(text) => /^\d{0,9}(\.\d{0,2})?$/.test(text) && setAmountText(text)}
            onFocus={() => setActive('amount')}
            onSubmitEditing={openCategories}
            submitBehavior="submit"
            autoFocus={!existing && !fixedAmount}
            editable={!fixedAmount}
            keyboardType="decimal-pad"
            returnKeyType="next"
            accessibilityLabel="Amount in rupees"
            style={[styles.value, styles.input]}
          />
          {fixedAmount && <Text style={styles.fixed}>Set by QR</Text>}
        </FieldRow>
        <FieldRow label="Category" active={active === 'category'} onPress={openCategories}>
          <Text style={styles.value} numberOfLines={1}>{category ? `${category.emoji} ${category.name}` : ''}</Text>
        </FieldRow>
        <FieldRow label="Note" active={active === 'note'}>
          <TextInput
            value={note}
            onChangeText={setNote}
            onFocus={() => setActive('note')}
            maxLength={200}
            accessibilityLabel="Note"
            style={[styles.value, styles.input]}
          />
        </FieldRow>
        {payee && (
          <FieldRow label="Pay with" onPress={() => setChoosingApp(true)}>
            <Text style={[styles.value, { flex: 1 }]}>{app.name}</Text>
            <Ionicons name="chevron-down" size={18} color={colors.muted} />
          </FieldRow>
        )}
        {status === 'pending' && (
          <View style={styles.pending}>
            <Text style={styles.pendingText}>Payment not confirmed</Text>
            <Button title="It was paid" variant="outline" onPress={confirmPaid} style={{ height: 40 }} />
          </View>
        )}

        <View style={styles.actions}>
          {payee ? (
            <>
              <Button title={amount ? `Finish & pay ${formatRupees(amount)}` : 'Finish & pay'} onPress={() => void finishAndPay()} style={{ flex: 2 }} />
              <Button title="Save only" variant="outline" onPress={() => void save(false)} style={{ flex: 1 }} />
            </>
          ) : (
            <>
              <Button title="Save" onPress={() => void save(false)} style={{ flex: 2 }} />
              {!existing && <Button title="Continue" variant="outline" onPress={() => void save(true)} style={{ flex: 1 }} />}
            </>
          )}
        </View>
      </ScrollView>

      {active === 'category' && (
        <View style={styles.panel}>
          <View style={styles.panelHeader}>
            <Text style={styles.panelTitle}>Category</Text>
            <IconButton name="add" color="#26282E" label="New category" onPress={() => setAddingCategory(true)} />
            <IconButton name="close" color="#26282E" label="Close categories" onPress={() => setActive(null)} />
          </View>
          <ScrollView contentContainerStyle={[styles.grid, { paddingBottom: bottom }]}>
            {choices.map((c) => (
              <Pressable
                key={c.id}
                onPress={() => {
                  setCategoryId(c.id);
                  setActive(null);
                }}
                style={({ pressed }) => [styles.gridCell, (pressed || c.id === categoryId) && { backgroundColor: colors.border }]}
                accessibilityRole="button"
              >
                <Text style={styles.gridText} numberOfLines={2}>{c.emoji} {c.name}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      )}
      <CategorySheet
        visible={addingCategory}
        kind={kind}
        editing={null}
        existing={choices}
        onClose={() => setAddingCategory(false)}
        onSaved={(newId) => {
          setCategoryId(newId);
          setActive(null);
        }}
      />
      <PaymentAppSheet visible={choosingApp} value={app.id} onClose={() => setChoosingApp(false)} />
    </KeyboardAvoidingView>
  );
}

function FieldRow({ label, active, onPress, children }: {
  label: string;
  active?: boolean;
  onPress?: () => void;
  children: ReactNode;
}) {
  const field = [styles.field, active && { borderColor: colors.accent, borderBottomWidth: 2 }];
  return (
    <View style={styles.fieldRow}>
      <Text style={styles.label}>{label}</Text>
      {onPress ? (
        <Pressable onPress={onPress} style={field} accessibilityRole="button" accessibilityLabel={label}>{children}</Pressable>
      ) : (
        <View style={field}>{children}</View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  payee: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.sunken, borderRadius: 10, padding: 14, marginBottom: 8 },
  payeeName: { color: colors.text, fontSize: 16, fontWeight: '600' },
  payeeId: { color: colors.muted, fontSize: 13, marginTop: 2 },
  kinds: { flexDirection: 'row', gap: 10, marginBottom: 8 },
  kind: { flex: 1, height: 42, borderRadius: 8, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.sunken, alignItems: 'center', justifyContent: 'center' },
  kindText: { color: colors.muted, fontSize: 16, fontWeight: '600' },
  fieldRow: { flexDirection: 'row', alignItems: 'center' },
  label: { width: 78, color: colors.muted, fontSize: 16 },
  field: { flex: 1, flexDirection: 'row', alignItems: 'center', height: 52, paddingHorizontal: 8, borderBottomWidth: 1, borderColor: colors.border },
  value: { color: colors.text, fontSize: 17 },
  input: { flex: 1, height: '100%', padding: 0 },
  fixed: { color: colors.muted, fontSize: 13 },
  pending: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 16 },
  pendingText: { color: '#FFCF40', fontSize: 15 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 24 },
  panel: { height: '42%', backgroundColor: colors.background },
  panelHeader: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#85868B', paddingLeft: 20, paddingRight: 8, height: 46 },
  panelTitle: { flex: 1, color: '#26282E', fontSize: 18 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  gridCell: { width: '33.333%', height: 64, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6, borderWidth: StyleSheet.hairlineWidth, borderColor: '#4A4C53' },
  gridText: { color: colors.text, fontSize: 15, textAlign: 'center' },
});
