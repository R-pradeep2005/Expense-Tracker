# Expense Tracker

Scan a UPI QR code, note what it was for, and pay. The expense is saved before the payment app opens.

Built with React Native, Expo SDK 58 and SQLite. All data stays on the phone.

## Run it in Expo Go

```
npm install
npm start
```

Scan the code in the terminal with Expo Go (SDK 58). Phone and computer must be on the same Wi-Fi.

## Get the home-screen widget

Expo Go can't show widgets, so the widget needs the installed app. Expo builds the APK in the cloud; you need a free
Expo account but no Android Studio.

```
npx eas-cli@latest login
npx eas-cli@latest build --platform android --profile preview
```

Install the APK, then use **More > Add QR scanner widget**, or long-press the home screen and choose Widgets.

## How paying works

1. The scanner reads UPI links and Bharat QR codes (`src/lib/upi.ts`).
2. **Finish & pay** saves the expense as unconfirmed, then opens the chosen app with the payee and amount filled in.
3. If the app reports success, the expense is marked paid. Many UPI apps report nothing, so otherwise the tracker asks.

You approve every payment with your UPI PIN inside the payment app. This app never sees the PIN or moves money.

Some UPI apps refuse payments started by other apps, mostly to personal (non-merchant) UPI IDs. If that happens, pay
by scanning inside the payment app and use **Save only** here.

## Checks

```
npm run typecheck
npm test
```
