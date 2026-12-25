import { CameraView, useCameraPermissions } from 'expo-camera';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, IconButton } from '@/components/ui';
import { parseUpiQr } from '@/lib/upi';
import { colors } from '@/theme';

const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

export default function ScanScreen() {
  const { top, bottom } = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  const [rejected, setRejected] = useState(false);
  // The camera reports the same code many times a second; act on it once.
  const done = useRef(false);

  const mayAsk = permission?.status === 'undetermined';
  useEffect(() => {
    if (mayAsk) void requestPermission();
  }, [mayAsk, requestPermission]);

  const onScanned = ({ data }: { data: string }) => {
    if (done.current) return;
    if (!parseUpiQr(data)) {
      setRejected(true);
      return;
    }
    done.current = true;
    router.replace({ pathname: '/expense', params: { qr: data } });
  };

  return (
    <View style={styles.screen}>
      {permission?.granted && (
        <CameraView
          style={StyleSheet.absoluteFill}
          enableTorch={torch}
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={onScanned}
        />
      )}
      <View style={[styles.bar, { paddingTop: top + 8 }]}>
        <IconButton name="close" size={28} label="Close scanner" onPress={close} />
        {permission?.granted && (
          <IconButton name={torch ? 'flash' : 'flash-outline'} label="Torch" onPress={() => setTorch(!torch)} />
        )}
      </View>
      {permission?.granted ? (
        <>
          <View style={styles.frame} pointerEvents="none" />
          <Text style={[styles.hint, rejected && { color: '#FFCF40' }]}>
            {rejected ? "That isn't a UPI payment code. Try another." : 'Point at any UPI QR code'}
          </Text>
        </>
      ) : (
        permission && (
          <View style={styles.permission}>
            <Text style={styles.hint}>Camera access is needed to scan QR codes.</Text>
            <Button
              title={permission.canAskAgain ? 'Allow camera' : 'Open settings'}
              onPress={() => void (permission.canAskAgain ? requestPermission() : Linking.openSettings())}
            />
          </View>
        )
      )}
      <View style={{ position: 'absolute', bottom: bottom + 24, left: 24, right: 24 }}>
        <Button title="Enter without scanning" variant="outline" onPress={() => router.replace('/expense')} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000', alignItems: 'center', justifyContent: 'center' },
  bar: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: 12, flexDirection: 'row', justifyContent: 'space-between' },
  frame: { width: 250, height: 250, borderRadius: 24, borderWidth: 3, borderColor: colors.accent },
  hint: { color: colors.text, fontSize: 16, textAlign: 'center', marginTop: 24, paddingHorizontal: 24 },
  permission: { gap: 20 },
});
