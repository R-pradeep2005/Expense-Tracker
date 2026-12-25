import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { PaymentAppSheet } from '@/components/payment-app-sheet';
import { ScreenTitle } from '@/components/ui';
import { usePaymentAppSetting } from '@/lib/db';
import { paymentApp } from '@/lib/upi';
import { colors } from '@/theme';
import { addWidgetToHomeScreen, widgetsAvailable } from '@/widget/widget';

export default function MoreScreen() {
  const [choosing, setChoosing] = useState(false);
  const app = paymentApp(usePaymentAppSetting());
  return (
    <View style={{ flex: 1 }}>
      <ScreenTitle title="More" />
      <Row icon="card-outline" title="Payment app" detail={app.name} onPress={() => setChoosing(true)} />
      <Row
        icon="qr-code-outline"
        title="Add QR scanner widget"
        detail={widgetsAvailable ? 'Puts a scan button on your home screen' : 'Needs the installed app. Expo Go has no widgets.'}
        onPress={widgetsAvailable ? () => void addWidgetToHomeScreen() : undefined}
      />
      <PaymentAppSheet visible={choosing} value={app.id} onClose={() => setChoosing(false)} />
    </View>
  );
}

function Row({ icon, title, detail, onPress }: {
  icon: 'card-outline' | 'qr-code-outline';
  title: string;
  detail: string;
  onPress?: () => void;
}) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={[styles.row, !onPress && { opacity: 0.55 }]} accessibilityRole="button">
      <Ionicons name={icon} size={24} color={colors.accent} />
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.detail}>{detail}</Text>
      </View>
      {onPress && <Ionicons name="chevron-forward" size={18} color={colors.muted} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 18, paddingVertical: 16, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  title: { color: colors.text, fontSize: 16 },
  detail: { color: colors.muted, fontSize: 13, marginTop: 2 },
});
