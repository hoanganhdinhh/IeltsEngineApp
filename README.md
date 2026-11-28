# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
   npx expo start
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **src/app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Google sign-in setup

Google sign-in requires a separate OAuth client ID for each platform, created in the same Google Cloud project as Firebase. Use the iOS bundle identifier from `app.json` for the iOS client; use the Android package name and the signing certificate's SHA-1 fingerprint(s) for the Android client. For the Web client, configure the app's authorized JavaScript origin and redirect URI. Enable Google as a sign-in provider in Firebase Authentication. If the OAuth consent screen is in Testing mode, add your account as a test user.

```env
EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=your_web_oauth_client_id
EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID=your_ios_oauth_client_id
EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID=your_android_oauth_client_id
```

Set these variables in the root `.env.local` file and in the EAS environment for cloud builds. Do not reuse one platform's OAuth client ID for another. The sign-in button stays unavailable on a platform until its client ID is configured. Restart Expo after changing local environment variables.

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **example** directory and create a blank **src/app** directory where you can start developing.

### Other setup steps

- To set up ESLint for linting, run `npx expo lint`, or follow our guide on ["Using ESLint and Prettier"](https://docs.expo.dev/guides/using-eslint/)
- If you'd like to set up unit testing, follow our guide on ["Unit Testing with Jest"](https://docs.expo.dev/develop/unit-testing/)
- Learn more about the TypeScript setup in this template in our guide on ["Using TypeScript"](https://docs.expo.dev/guides/typescript/)

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.

## Premium bank transfer setup

Premium costs 199,000 VND for 30 days. The app creates a pending Firestore transaction and displays a VietQR transfer code. After the user reports the transfer, an admin must verify the money arrived before granting Premium.

Set the receiving account details in the root `.env.local` file and in the EAS environment for cloud builds:

```env
EXPO_PUBLIC_VIETQR_BANK_ID=MB
EXPO_PUBLIC_VIETQR_ACCOUNT_NO=your_receiving_account_number
EXPO_PUBLIC_VIETQR_ACCOUNT_NAME=YOUR_ACCOUNT_HOLDER_NAME
```

These are public recipient details embedded in the app, not banking credentials. The QR image is loaded from VietQR's image service and includes the transfer amount and unique order code.

The copy buttons use the native `expo-clipboard` module. After installing or changing this dependency, rebuild and reinstall the iOS development client before using copy:

```bash
npx eas-cli@latest build --profile development --platform ios
```

Then start Metro with `npx expo start` and open the new build.

The client only creates transactions with `pending` status and can report them for review as `pending_review`. It never marks a payment as paid and never activates a subscription. After verifying the transfer, an admin should mark the transaction `paid` and set `subscriptions/{uid}` to `plan: premium`, `status: active`, and `currentPeriodEnd` to a Firestore Timestamp 30 days in the future. The subscription listener then unlocks Games.

## Firebase security rules

The repository includes `firestore.rules` and `storage.rules`, mapped in `firebase.json`. Firestore defaults to denying access; game content and the leaderboard are readable, leaderboard entries are create-only, users can access their own user/OTP documents, and transfer requests are scoped to their owner. A client can only create a fixed-price pending transfer and report it for review. Client writes to `subscriptions` and paid transactions are denied; activate Premium only after verifying the bank transfer using a trusted admin workflow.

Deploy to the intended Firebase project with:

```bash
firebase deploy --only firestore:rules,storage
```

This replaces the deployed rules for those services. Confirm the selected Firebase project before deploying. Any additional collections used by other app features must be explicitly added to the rules rather than covered by a permissive catch-all.
