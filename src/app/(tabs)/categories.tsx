import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';

import { CategorySheet } from '@/components/category-sheet';
import { IconButton, ScreenTitle, Tabs } from '@/components/ui';
import { archiveCategory, useCategories, type Category, type Kind } from '@/lib/db';
import { colors } from '@/theme';

export default function CategoriesScreen() {
  const [kind, setKind] = useState<Kind>('expense');
  const [sheet, setSheet] = useState<{ editing: Category | null } | null>(null);
  const categories = useCategories()?.filter((c) => c.kind === kind && !c.archived) ?? [];

  const remove = (category: Category) => {
    if (categories.length === 1) {
      Alert.alert('Keep at least one category', 'Add another one before deleting this.');
      return;
    }
    Alert.alert(`Delete ${category.name}?`, 'Past transactions keep this category.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => void archiveCategory(category.id) },
    ]);
  };

  return (
    <View style={{ flex: 1 }}>
      <ScreenTitle title="Categories">
        <IconButton name="add" size={28} label="Add category" onPress={() => setSheet({ editing: null })} />
      </ScreenTitle>
      <Tabs
        value={kind}
        onChange={setKind}
        options={[{ value: 'income', label: 'Income' }, { value: 'expense', label: 'Expense' }]}
      />
      <ScrollView>
        {categories.map((c) => (
          <View key={c.id} style={styles.row}>
            <View style={[styles.dot, { backgroundColor: c.color }]} />
            <Text style={styles.name} numberOfLines={1}>{c.emoji}  {c.name}</Text>
            <IconButton name="pencil-outline" size={20} label={`Edit ${c.name}`} onPress={() => setSheet({ editing: c })} />
            <IconButton name="trash-outline" size={20} color={colors.muted} label={`Delete ${c.name}`} onPress={() => remove(c)} />
          </View>
        ))}
      </ScrollView>
      <CategorySheet
        visible={!!sheet}
        kind={kind}
        editing={sheet?.editing ?? null}
        existing={categories}
        onClose={() => setSheet(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingLeft: 18, paddingRight: 8, paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  dot: { width: 10, height: 10, borderRadius: 5, marginRight: 14 },
  name: { flex: 1, color: colors.text, fontSize: 16 },
});
