import Constants, { ExecutionEnvironment } from 'expo-constants';
import { createElement } from 'react';
import { Platform } from 'react-native';

/** Expo Go doesn't contain the widget's native code, and importing the library there crashes. */
export const widgetsAvailable =
  Platform.OS === 'android' && Constants.executionEnvironment !== ExecutionEnvironment.StoreClient;

type Library = typeof import('react-native-android-widget');
const library = () => require('react-native-android-widget') as Library;
const scanWidget = () => createElement((require('./scan-widget') as typeof import('./scan-widget')).ScanWidget);

export function registerWidget() {
  if (!widgetsAvailable) return;
  library().registerWidgetTaskHandler(async ({ widgetAction, renderWidget }) => {
    if (widgetAction !== 'WIDGET_DELETED') renderWidget(scanWidget());
  });
}

/** Shows Android's own "add to home screen" prompt. */
export async function addWidgetToHomeScreen() {
  await library().requestPinWidget({ widgetName: 'Scan' });
}
