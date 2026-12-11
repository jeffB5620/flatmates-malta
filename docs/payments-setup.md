# Payments setup (step 7)

The app sells two 3-month passes through the App Store (and later Google Play), using RevenueCat:

| Pass                                                 | Product ID        | Price                  | Apple type                |
| ---------------------------------------------------- | ----------------- | ---------------------- | ------------------------- |
| Seeker pass                                          | `seeker_pass_3m`  | €4.99                  | Non-Renewing Subscription |
| Host pass                                            | `host_pass_3m`    | €9.99                  | Non-Renewing Subscription |
| Host pass, for someone who already has a Seeker pass | `host_upgrade_3m` | €4.99 (the difference) | Non-Renewing Subscription |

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

Restart the app server after changing `.env`. Test purchases on a **real iPhone**: in the
simulator Apple's sandbox sign-in fails with "Your identity couldn't be verified" and there is no
sandbox account setting. The simulator is still fine for checking that the price loads.

To put the development app on an iPhone (unlocked, same Wi-Fi as the Mac), build with automatic
signing so Xcode can make the profile, then install and point it at the Mac:

    cd ios && xcodebuild -workspace FlatmatesMalta.xcworkspace -scheme FlatmatesMalta \
      -configuration Debug -destination id=<iphone-udid> -derivedDataPath build-device \
      -allowProvisioningUpdates build
    xcrun devicectl device install app --device <iphone-udid> build-device/Build/Products/Debug-iphoneos/FlatmatesMalta.app
    xcrun devicectl device process launch --device <iphone-udid> \
      --payload-url "com.jeffbuttigieg.flatmates://expo-development-client/?url=http%3A%2F%2F<mac-ip>%3A8083" \
      com.jeffbuttigieg.flatmates

Open a pass screen and pay; Apple asks for the sandbox tester's email and password. RevenueCat →
the webhook page lists the event, Supabase → passes shows the new row with the store transaction id.
Sandbox purchases are recorded like real ones (Apple's reviewers buy with sandbox accounts too).

First end-to-end test passed on 7 Dec 2026: Host pass bought on an iPhone with a sandbox tester,
row created by the webhook for 3 months.

Setup notes from that day:

- The In-App Purchase key is team-wide: Flatmates reuses the "RevenueCat" key (Key ID `RCJJDVTF6N`)
  made for IQ Card; RevenueCat's "Select existing key" picks it.
- RevenueCat project "Flatmates Malta". Products were added by hand (Import needs an App Store
  Connect API key, which we don't use); "Store status: Could not check" is harmless for the same reason.
- No RevenueCat offering is set up, so the development build shows a red "Error fetching offerings"
  log. The app reads products directly and doesn't need one.
- Sandbox tester passwords can't be reset in App Store Connect; make a new tester instead.

## Free and company passes

Two ways in without paying in the store (`supabase/migrations/20261216000000_free_and_company_passes.sql`):

- **Founding members:** the first 30 people looking for a room and the first 30 hosts get their
  first 3-month pass free. The pass screen shows "Claim my free founding pass" and how many places
  are left. One each; the button disappears when the 30 are gone.
- **Company codes:** a company pays you directly (invoice, bank transfer), you make a code with a
  number of places, and each employee types it on the pass screen ("Got a code from your company?").
  They get a 3-month pass: a Host pass if they're a host, a Seeker pass otherwise.

**Making a company code** (Supabase → SQL Editor → New query, change the four values, Run):

```sql
insert into company_codes (code, company, places, expires_at)
values ('ACME2027', 'Acme Ltd', 20, '2027-12-31');
```

Codes are capital letters, numbers and dashes, 4 to 30 long. Leave `expires_at` as `null` for no end date.

**Seeing how many places each company has used:** `select * from company_code_usage;`

**Adding places:** `update company_codes set places = 40 where code = 'ACME2027';`
**Stopping a code:** `update company_codes set active = false where code = 'ACME2027';`

Apple allows this because the company buys directly for its own staff (App Store guideline 3.1.3(c),
"Enterprise Services"). Don't sell codes to individuals: people paying for themselves must use the
in-app purchase.

## Seeker who finds a flat

A seeker on their own who finds a flat with a free room taps **I've found a flat with a room to
fill** in Account, fills in the room and becomes a host. If they have a Seeker pass running, the
Host pass screen offers `host_upgrade_3m` (the difference, €4.99) instead of the full €9.99; it
gives a normal 3-month Host pass. Roomies who have a flat don't need any of this: they add it on the
roomie screen, free.

`host_upgrade_3m` was created on 9 Dec 2026 in App Store Connect (Non-Renewing Subscription, Malta
base price €4.99, all 175 countries, English (U.K.) name "Host pass upgrade") and in RevenueCat
(non-renewing subscription, like the other two). It still needs its review screenshot (checklist
item 9), and the webhook must be redeployed before a purchase of it is recorded.

## Not done yet

- **Keep the webhook on "Both Production and Sandbox".** Apple's reviewers buy with sandbox
  accounts; production-only would leave them without the pass and get the app rejected. Only
  sandbox testers we create can make sandbox purchases.
- **Boost** (in the spec) has no product yet.

## Google Play (set up 11 Dec 2026)

- **Play Console → Monetise with Play → One-time products:** `seeker_pass_3m`, `host_pass_3m` and
  `host_upgrade_3m`, each with one purchase option `buy` (type Buy, backwards compatible), Digital
  content, all 174 countries. Prices were set in bulk from a pre-VAT EUR amount so that every euro
  country shows the same price as the App Store: €4.23 → €4.99, €8.47 → €9.99. (Entering €4.99 adds
  VAT on top and gives €5.99.)
- **RevenueCat → Apps → "Flatmates Malta (Play Store)":** package `com.jeffbuttigieg.flatmates`, the
  three products added by hand as **Consumable** (so a pass can be bought again; non-consumable would
  allow only one purchase per person ever). The public key (`goog_…`) is in `.env` as
  `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY`.
- **Service account:** RevenueCat checks Play purchases with the `revenuecat@prospectiq-511017`
  service account (shared with IQ Card). It has View app information, View financial data and Manage
  orders and subscriptions on Flatmates Malta in Play Console → Users and permissions. Its JSON key
  (`prospectiq-511017-…json`, in `~/Developer/ProspectIQ-wallet-keys/`) is uploaded on the RevenueCat
  app page under "Service Account Credentials JSON".
- **Testing:** add testers' Google accounts under Play Console → Settings → License testing so they
  can buy without being charged.
