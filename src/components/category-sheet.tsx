import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { addCategory, updateCategory, type Category, type Kind } from '@/lib/db';
import { colors } from '@/theme';

import { BottomSheet, Button } from './ui';

const SWATCHES = [
  '#FF6F61', '#FF9650', '#FFCF40', '#BFE84A', '#45B36B', '#3CC6B4',
  '#4FC3E8', '#5B9BF3', '#9B7BEA', '#EF6FB0', '#C08A5B', '#9AA0A6',
];

type Props = {
  kind: Kind;
  /** The category to edit, or null to create one. */
  editing: Category | null;
  /** Active categories of this kind, used to refuse duplicate names. */
  existing: Category[];
  onClose: () => void;
  onSaved?: (id: number) => void;
};

export function CategorySheet({ visible, ...props }: Props & { visible: boolean }) {
  return (
    <BottomSheet
      visible={visible}
      title={props.editing ? 'Edit category' : `New ${props.kind} category`}
      onClose={props.onClose}
    >
      {visible && <CategoryForm {...props} />}
    </BottomSheet>
  );
}

function CategoryForm({ kind, editing, existing, onClose, onSaved }: Props) {
  const [name, setName] = useState(editing?.name ?? '');
  const [emoji, setEmoji] = useState(editing?.emoji ?? '');
  const [color, setColor] = useState(editing?.color ?? SWATCHES[existing.length % SWATCHES.length]);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');

  const save = async () => {
    const values = { name: name.trim(), emoji: emoji.trim() || '🏷️', color };
    if (existing.some((c) => c.id !== editing?.id && c.name.toLowerCase() === values.name.toLowerCase())) {
      setProblem(`You already have a category called ${values.name}.`);
      return;
    }
    setBusy(true);
    try {
      let id = editing?.id;
      if (id) await updateCategory(id, values);
      else id = await addCategory({ ...values, kind });
      onSaved?.(id);
      onClose();
    } catch {
      setProblem("Couldn't save. Please try again.");
      setBusy(false);
    }
  };

  return (
    <View style={{ gap: 18, paddingTop: 8 }}>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <TextInput
          value={emoji}
          onChangeText={setEmoji}
          placeholder="🏷️"
          placeholderTextColor={colors.muted}
          maxLength={12}
          accessibilityLabel="Emoji"
          style={[styles.input, { width: 64, textAlign: 'center' }]}
        />
        <TextInput
          value={name}
          onChangeText={(text) => {
            setName(text);
            setProblem('');
          }}
          placeholder="Category name"
          placeholderTextColor={colors.muted}
          maxLength={40}
          autoFocus={!editing}
          accessibilityLabel="Category name"
          style={[styles.input, { flex: 1 }]}
        />
      </View>
      {problem !== '' && <Text style={styles.problem}>{problem}</Text>}
      <View style={styles.swatches}>
        {SWATCHES.map((swatch, i) => (
          <Pressable
            key={swatch}
            onPress={() => setColor(swatch)}
            style={[styles.swatch, { backgroundColor: swatch }, swatch === color && styles.swatchSelected]}
            accessibilityRole="radio"
            accessibilityLabel={`Color ${i + 1}`}
            accessibilityState={{ checked: swatch === color }}
          />
        ))}
      </View>
      <Button title="Save category" onPress={() => void save()} disabled={busy || !name.trim()} />
    </View>
  );
}

const styles = StyleSheet.create({
  input: { color: colors.text, fontSize: 17, backgroundColor: colors.sunken, borderRadius: 10, paddingHorizontal: 14, height: 50 },
  problem: { color: colors.accent, fontSize: 14 },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  swatch: { width: 38, height: 38, borderRadius: 19 },
  swatchSelected: { borderWidth: 3, borderColor: colors.text },
});
