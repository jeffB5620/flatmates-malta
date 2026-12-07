# Payments setup (step 7)

The app sells two 3-month passes through the App Store (and later Google Play), using RevenueCat:

| Pass | Product ID | Price | Apple type |
| --- | --- | --- | --- |
| Seeker pass | `seeker_pass_3m` | €4.99 | Non-Renewing Subscription |
| Host pass | `host_pass_3m` | €9.99 | Non-Renewing Subscription |

How a purchase flows: the store → RevenueCat → our webhook (`supabase/functions/revenuecat-webhook`)
→ `record_store_pass` writes the pass into `passes` → the app sees it and unlocks. The app never
writes a pass itself. A refund ends the pass (`end_store_pass`). Buying again early adds the
3 months after the current pass ends.

The product IDs are in three places and must match: App Store Connect / Google Play,
`src/features/payments/purchases.ts` and `supabase/functions/revenuecat-webhook/event.ts`.

## 1. Apple (developer.apple.com and App Store Connect)

1. **Agreements:** App Store Connect → Business: the **Paid Apps** agreement must be active, with bank
   and tax details filled in. Without it, in-app purchases don't load.
2. **App ID:** developer.apple.com → Certificates, IDs & Profiles → Identifiers → + → App IDs → App:
   bundle ID `com.jeffbuttigieg.flatmates`, with **Sign in with Apple** ticked.
3. **App record:** App Store Connect → Apps → + → New App: iOS, name, primary language,
   bundle ID `com.jeffbuttigieg.flatmates`, SKU `flatmates-malta`.
4. **Products:** in the app → Monetization → In-App Purchases → +, type **Non-Renewing Subscription**,
   once for each row of the table above (reference name, product ID, price, a display name and
   description in English).
5. **In-App Purchase key:** Users and Access → Integrations → In-App Purchase → generate a key.
   Download the `.p8` file **once** and keep it with the other keys outside any repository.
   Note the Key ID and the Issuer ID.
6. **Sandbox tester** (for testing without paying): Users and Access → Sandbox → Test Accounts → +.

## 2. RevenueCat (app.revenuecat.com)

1. Create a project, then add an **App Store** app with bundle ID `com.jeffbuttigieg.flatmates`
   and upload the In-App Purchase key (`.p8`, Key ID, Issuer ID).
2. Product catalog → Products → import `seeker_pass_3m` and `host_pass_3m`.
3. API keys: copy the **public** Apple key (starts `appl_`) into `.env` as
   `EXPO_PUBLIC_REVENUECAT_IOS_KEY`. Never use a secret key (`sk_`) in the app.
4. Integrations → Webhooks → add: URL
   `https://kohrxadgwrgdwtzfpcxo.supabase.co/functions/v1/revenuecat-webhook`, and the
   authorization header value from step 3.2 below.

## 3. Supabase

1. SQL Editor: run `supabase/migrations/20261210000000_payments.sql`.
2. Deploy the webhook with JWT checks off (RevenueCat doesn't sign in to Supabase) and give it the
   shared secret:

   ```
   npx supabase login
   npx supabase functions deploy revenuecat-webhook --no-verify-jwt --project-ref kohrxadgwrgdwtzfpcxo
   npx supabase secrets set REVENUECAT_WEBHOOK_AUTH=<long random value> --project-ref kohrxadgwrgdwtzfpcxo
   ```

   The same value goes into RevenueCat's webhook authorization header (2.4).

## 4. Testing

Rebuild the app after changing `.env` (`npm run ios`). Sign in to the sandbox tester on the
simulator or phone (Settings → App Store → Sandbox Account), open a pass screen and pay. RevenueCat
→ Customers shows the purchase, Supabase → Table Editor → passes shows the new pass.
Sandbox purchases are recorded like real ones (Apple's reviewers buy with sandbox accounts too).

## Not done yet

- **Google Play:** create the same two products (one-time products) in Play Console, add a Play Store
  app in RevenueCat and set `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY`. Do this before the Android release.
- **Boost** (in the spec) has no product yet.
