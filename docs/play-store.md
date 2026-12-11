# Google Play submission: Flatmates Malta

Everything Play Console asks for before the first production release, with the answers ready.
App: **Flatmates Malta**, package `com.jeffbuttigieg.flatmates`, on the Top Notch Play account (developer name
"ProspectIQ"). The answers match what Apple was told (see [app-store.md](app-store.md)).

## Already done (11 Dec 2026)

- Store listing: name, short and full description, icon, feature graphic, six phone screenshots
  (`docs/play-store/`).
- Internal testing: build 2 (1.0.0) is available to the "IQ Card Testing" list.
- Play App Signing is on; Google sign-in has an Android client for Google's signing key.
- The three passes are live in Play and connected to RevenueCat (see [payments-setup.md](payments-setup.md)).
- RevenueCat's service account has access to the app.

## App content (Jeff fills these in)

Play Console → Flatmates Malta → **Policy and programmes** → **App content**. These are legal declarations, so
Jeff answers them himself. Each one opens with **Start declaration**. Save each one before going to the next.

### 1. Privacy policy

- URL: `https://jeffbuttigieg.com/flatmates-malta/privacy/`

### 2. Ads

- Does your app contain ads? **No, my app does not contain ads.**

### 3. Sign-in details (access for Google's reviewers)

- **All or some functionality in my app is restricted.**
- Add instructions:
  - Name: `Review account`
  - Username: the review account's email (the same one given to Apple)
  - Password: its password
  - Any other information:

    > The account is a person looking for a room. It already has a seeker pass and is matched with Giulia, a test host, so you can open Messages (top left) and chat with her. Your messages don't reach a real person. Tap "I already have an account" on the first screen to sign in.

- "Allow Android to use the credentials you provide for performance and app compatibility testing": tick it.

### 4. Content ratings

**Start questionnaire.**

- Email address: yours.
- Category: **Social or communication** (the app's main purpose is people chatting with each other). If that
  category isn't offered, choose **All other app types**.
- Questions:
  - Violence, fear, sexuality, language, controlled substances, crude humour, gambling: **No** to all.
  - Do users interact or exchange content with each other (chat)? **Yes.**
  - Can users share personal information with other users? **Yes** (they can share details in chat).
  - Can users share their current physical location with others? **No.**
  - Does the app allow buying digital goods? **Yes** (the 3-month passes).
  - Is the app a web browser or search engine? **No.**
  - Does the app contain news, or is it a dating app? **No.** It matches flatmates, not dates.
- **Save**, then **Next**, then **Submit**. The result will probably be PEGI 12 / Teen because of the chat. That
  is the store's rating. The app itself is still 18+ (next section).

### 5. Target audience and content

- Target age groups: tick **18 and over** only.
- Could the app appeal to children? **No.**
- Store listing check ("might unintentionally appeal to children"): **No.**
- Save.

### 6. Data safety

The longest form. Answer:

**Data collection and security**

- Does your app collect or share any of the required user data types? **Yes.**
- Is all of the user data collected by your app encrypted in transit? **Yes.**
- Which of the following methods of account creation does your app support? Tick **Username and password**
  (email and password) and **OAuth** (Sign in with Google and Apple).
- Delete account URL: `https://jeffbuttigieg.com/flatmates-malta/privacy/` (its "How long we keep it" and "Your
  rights" sections explain Account → Delete account in the app, and give an email for anything else).
- Can users ask for some of their data to be deleted without deleting their account? **Yes** (they can
  delete photos, answers and chats themselves, or email).

**Data types.** Tick only these. For each one: **Collected: Yes. Shared: No.** Processed ephemerally: **No.**
Required or optional: as shown. Purpose: **App functionality** only (also **Account management** where shown).

| Section in Play's form | Data type                                                                      | Required or optional | Purposes                              |
| ---------------------- | ------------------------------------------------------------------------------ | -------------------- | ------------------------------------- |
| Personal info          | Name (first name)                                                              | Required             | App functionality, Account management |
| Personal info          | Email address                                                                  | Required             | App functionality, Account management |
| Personal info          | User IDs                                                                       | Required             | App functionality, Account management |
| Personal info          | Other info (date of birth, gender, nationality, languages)                     | Required             | App functionality                     |
| Financial info         | Purchase history                                                               | Optional             | App functionality                     |
| Messages               | Other in-app messages (chat)                                                   | Optional             | App functionality                     |
| Photos and videos      | Photos                                                                         | Optional             | App functionality                     |
| App activity           | Other user-generated content (profile answers, bio, interests, music, reports) | Required             | App functionality                     |
| Device or other IDs    | Device or other IDs (push token)                                               | Optional             | App functionality                     |

Leave everything else unticked: location, contacts, calendar, audio, files, health, web browsing, app
interactions, search history, installed apps, crash logs, diagnostics, and race, religion, sexual orientation and
political beliefs.

"Shared" is **No** for all of them: Google's definition doesn't count companies that process data on our behalf
(Supabase, RevenueCat, Expo), and other users seeing your profile is the app's purpose, not sharing.

Then **Next**, check the preview, **Save**.

### 7. Advertising ID

- Does your app use advertising ID? **No.** (The build doesn't ask for it.)

### 8. Government apps

- **No.**

### 9. Financial features

- Tick **My app doesn't provide any financial features.** (Buying a pass isn't a financial feature.)

### 10. Health apps

- Tick **My app doesn't have any health features.**

### 11. App-level trader status and Terms of Service

- This app is offered by a trader: **Yes** (your developer account is a trader account, the same as for Apple).
- Terms of Service URL: `https://jeffbuttigieg.com/flatmates-malta/terms/`

## Store settings

Play Console → **Grow users** → **Store presence** → **Store settings**:

- App category: **Lifestyle**. Tags: Lifestyle, Social (up to 5; pick what fits).
- Contact details: email `jeff@jeffbuttigieg.com`, website `https://flatmatesmalta.com/`. Phone is optional.

## Going to production

1. Play Console → **Test and release** → **Production** → **Countries / regions**: add all (or the same list as
   Apple: everywhere).
2. **Create new release** → **Add from library** → pick build 2 → release notes → **Next** → **Save and publish**.
   That sends it to Google's review (usually a few days for a new app).
3. New personal developer accounts must run a 14-day closed test with 12 testers first. The Top Notch account is an
   organisation account, so this doesn't apply; if Play Console asks for it anyway, tell Claude.

## Later

- The build still lists two permissions it doesn't use (`SYSTEM_ALERT_WINDOW`, from React Native's developer
  menu, and `WRITE_EXTERNAL_STORAGE`). They don't block review, but the next build can drop them with
  `android.blockedPermissions` in `app.json`.
- RevenueCat suggests "Google developer notifications" (instant purchase and refund updates). Payments work without it.
