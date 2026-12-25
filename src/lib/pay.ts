import { startActivityAsync } from 'expo-intent-launcher';
import { Alert, Linking, Platform } from 'react-native';

import { deleteTransaction, markPaid } from './db';
import { formatRupees } from './money';
import { buildPayUrl, paymentApp, readOutcome, type PaymentAppId, type PaymentOutcome, type UpiPayee } from './upi';

async function openUrl(url: string): Promise<PaymentOutcome> {
  if (Platform.OS !== 'android') {
    await Linking.openURL(url);
    return 'unknown';
  }
  const result = await startActivityAsync('android.intent.action.VIEW', { data: url });
  return readOutcome(result.extra as Record<string, unknown> | undefined);
}

async function openPaymentApp(payee: UpiPayee, amount: number, app: PaymentAppId) {
  try {
    return await openUrl(buildPayUrl(payee, amount, app));
  } catch (error) {
    if (app === 'any') throw error;
    // The chosen app isn't installed: let Android offer whichever UPI apps are.
    return openUrl(buildPayUrl(payee, amount, 'any'));
  }
}

/** Opens the payment app for an expense that is already saved, then settles its status. */
export async function payAndConfirm(id: number, payee: UpiPayee, amount: number, app: PaymentAppId) {
  let title = 'Did the payment go through?';
  let message = `${formatRupees(amount)} to ${payee.name}`;
  try {
    const outcome = await openPaymentApp(payee, amount, app);
    if (outcome === 'success') {
      await markPaid(id);
      return;
    }
    if (outcome === 'failed') title = 'The payment failed';
  } catch {
    title = `Couldn't open ${app === 'any' ? 'a UPI app' : paymentApp(app).name}`;
    message = `No UPI app could be opened. ${message} is saved as unconfirmed.`;
  }
  Alert.alert(title, message, [
    { text: 'Decide later', style: 'cancel' },
    { text: 'Not paid, delete', style: 'destructive', onPress: () => void deleteTransaction(id) },
    { text: 'Paid, keep', onPress: () => void markPaid(id) },
  ]);
}
