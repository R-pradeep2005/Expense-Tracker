import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState, type ComponentProps, type ReactNode } from 'react';
import { Animated, KeyboardAvoidingView, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { periodLabel, shiftPeriod, type Period } from '@/lib/dates';
import { colors } from '@/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

export function IconButton({ name, label, onPress, color = colors.text, size = 24 }: {
  name: IconName;
  label: string;
  onPress: () => void;
  color?: string;
  size?: number;
}) {
  return (
    <Pressable onPress={onPress} hitSlop={8} style={styles.icon} accessibilityRole="button" accessibilityLabel={label}>
      <Ionicons name={name} size={size} color={color} />
    </Pressable>
  );
}

export function PeriodHeader({ date, period, onChange, children }: {
  date: Date;
  period: Period;
  onChange: (date: Date) => void;
  children?: ReactNode;
}) {
  const { top } = useSafeAreaInsets();
  return (
    <View style={[styles.header, { paddingTop: top + 8 }]}>
      <IconButton name="chevron-back" label={`Previous ${period}`} onPress={() => onChange(shiftPeriod(date, period, -1))} />
      <Text style={styles.headerTitle}>{periodLabel(date, period)}</Text>
      <IconButton name="chevron-forward" label={`Next ${period}`} onPress={() => onChange(shiftPeriod(date, period, 1))} />
      <View style={styles.headerActions}>{children}</View>
    </View>
  );
}

export function ScreenTitle({ title, onBack, children }: { title: string; onBack?: () => void; children?: ReactNode }) {
  const { top } = useSafeAreaInsets();
  return (
    <View style={[styles.header, { paddingTop: top + 8 }]}>
      {onBack && <IconButton name="arrow-back" label="Back" onPress={onBack} />}
      <Text style={[styles.headerTitle, { marginLeft: 8 }]}>{title}</Text>
      <View style={styles.headerActions}>{children}</View>
    </View>
  );
}

export function Tabs<T extends string>({ value, options, onChange }: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <View style={styles.tabs} accessibilityRole="tablist">
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            style={[styles.tab, selected && styles.tabSelected]}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
          >
            <Text style={[styles.tabText, selected && { color: colors.text }]} numberOfLines={1}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Button({ title, onPress, variant = 'primary', disabled, style }: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'outline';
  disabled?: boolean;
  style?: ComponentProps<typeof View>['style'];
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.button,
        variant === 'primary' ? styles.buttonPrimary : styles.buttonOutline,
        (pressed || disabled) && { opacity: 0.6 },
        style,
      ]}
    >
      <Text style={styles.buttonText} numberOfLines={1}>{title}</Text>
    </Pressable>
  );
}

export function BottomSheet({ visible, title, onClose, children }: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const { bottom } = useSafeAreaInsets();
  // The backdrop fades (via Modal) while only the sheet itself slides up.
  const [offset] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!visible) return;
    offset.setValue(400);
    Animated.timing(offset, { toValue: 0, duration: 240, useNativeDriver: true }).start();
  }, [visible, offset]);
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView behavior="padding" style={styles.sheetRoot}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
        <Animated.View style={[styles.sheet, { paddingBottom: bottom + 16, transform: [{ translateY: offset }] }]}>
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>{title}</Text>
            <IconButton name="close" label="Close" onPress={onClose} />
          </View>
          {children}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function OptionRow({ title, hint, selected, onPress }: {
  title: string;
  hint?: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={styles.option} accessibilityRole="radio" accessibilityState={{ checked: selected }}>
      <View style={{ flex: 1 }}>
        <Text style={styles.optionTitle}>{title}</Text>
        {hint && <Text style={styles.optionHint}>{hint}</Text>}
      </View>
      <Ionicons
        name={selected ? 'radio-button-on' : 'radio-button-off'}
        size={22}
        color={selected ? colors.accent : colors.muted}
      />
    </Pressable>
  );
}

export const Empty = ({ text }: { text: string }) => <Text style={styles.empty}>{text}</Text>;

const styles = StyleSheet.create({
  icon: { padding: 8 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingBottom: 8 },
  headerTitle: { color: colors.text, fontSize: 19 },
  headerActions: { flex: 1, flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center' },
  tabs: { flexDirection: 'row', borderBottomWidth: 1, borderColor: colors.border },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 14, borderBottomWidth: 3, borderColor: 'transparent' },
  tabSelected: { borderColor: colors.accent },
  tabText: { color: colors.muted, fontSize: 16, fontWeight: '600' },
  button: { height: 54, borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  buttonPrimary: { backgroundColor: colors.accent },
  buttonOutline: { borderWidth: 1, borderColor: colors.muted },
  buttonText: { color: colors.text, fontSize: 16, fontWeight: '500' },
  sheetRoot: { flex: 1, justifyContent: 'flex-end', backgroundColor: '#00000099' },
  sheet: { backgroundColor: colors.panel, borderTopLeftRadius: 18, borderTopRightRadius: 18, paddingHorizontal: 20, paddingTop: 12 },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  sheetTitle: { color: colors.text, fontSize: 18, fontWeight: '600' },
  option: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  optionTitle: { color: colors.text, fontSize: 16 },
  optionHint: { color: colors.muted, fontSize: 13, marginTop: 2 },
  empty: { color: colors.muted, fontSize: 15, textAlign: 'center', padding: 48 },
});
