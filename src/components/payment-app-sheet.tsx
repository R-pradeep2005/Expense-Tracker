import { setSetting } from '@/lib/db';
import { PAYMENT_APPS, type PaymentAppId } from '@/lib/upi';

import { BottomSheet, OptionRow } from './ui';

/** Picks the app that Finish opens. The choice is remembered for next time. */
export function PaymentAppSheet({ visible, value, onClose }: {
  visible: boolean;
  value: PaymentAppId;
  onClose: () => void;
}) {
  return (
    <BottomSheet visible={visible} title="Pay with" onClose={onClose}>
      {PAYMENT_APPS.map((app) => (
        <OptionRow
          key={app.id}
          title={app.name}
          hint={app.hint}
          selected={app.id === value}
          onPress={() => {
            void setSetting('paymentApp', app.id);
            onClose();
          }}
        />
      ))}
    </BottomSheet>
  );
}
