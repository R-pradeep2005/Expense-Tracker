import { FlexWidget, SvgWidget, TextWidget } from 'react-native-android-widget';

const QR_ICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-linejoin="round">
<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>
<path d="M14 14h3v3h-3zM18 18h3v3h-3zM19 14h2M14 20h2" stroke-linecap="round"/></svg>`;

export function ScanWidget() {
  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: 'expensetracker://scan' }}
      accessibilityLabel="Scan QR to pay"
      style={{
        height: 'match_parent',
        width: 'match_parent',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#FF6158',
        borderRadius: 22,
      }}
    >
      <SvgWidget svg={QR_ICON} style={{ width: 34, height: 34 }} />
      <TextWidget text="Scan & pay" style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '600', marginTop: 4 }} />
    </FlexWidget>
  );
}
