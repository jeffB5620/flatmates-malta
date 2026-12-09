# App Store submission: Flatmates Malta

Everything App Store Connect asks for before the first release, with the text ready to paste.
App: **Flatmates Malta**, bundle ID `com.jeffbuttigieg.flatmates`, version 1.0.0.

## Still to do before submitting

| #   | What                                                                                                       | Who                                       | Why                                                                 |
| --- | ---------------------------------------------------------------------------------------------------------- | ----------------------------------------- | ------------------------------------------------------------------- |
| 5   | **A review account** for Apple: a seeker with a pass, already matched with someone, with a chat to look at | Jeff (steps under App Review information) | Reviewers must be able to see the paid features without paying.     |
| 7   | **Screenshots**: 6 taken, in `docs/app-store-screenshots/`; upload them (steps under Screenshots)          | Jeff (App Store Connect)                  | Required. One set is enough: Apple scales them for smaller iPhones. |
| 8   | Paid Apps agreement active, with bank and tax details                                                      | Jeff (App Store Connect → Business)       | The passes can't be sold without it. See payments-setup.md.         |
| 9   | Both passes attached to the version under **In-App Purchases**, each with a review screenshot              | Jeff, with screenshots from Claude        | First-time in-app purchases are reviewed together with the app.     |

## Screenshots

Six screenshots for the 6.9-inch iPhone, each exactly 1320 × 2868, taken in the iOS Simulator
(iPhone 18 Pro Max) with the app's demo people. No real person appears in them. Upload them in
this order; the first two are the ones people see in search results.

| Order | File                     | Shows                                                                  |
| ----- | ------------------------ | ---------------------------------------------------------------------- |
| 1     | `01-matches.png`         | Your matches: Giulia, 85% match, photos blurred until you both say yes |
| 2     | `02-its-a-match.png`     | It's a match, with a Message button                                    |
| 3     | `03-how-you-compare.png` | How you compare: you and Giulia side by side                           |
| 4     | `04-the-room.png`        | The room from a host: Gzira, €650 a month with bills, free from 1 Jan  |
| 5     | `05-chat.png`            | A chat with the flat shared in it and a meet-up suggested              |
| 6     | `06-safety.png`          | Safety: "never pay before seeing the room", and Report or Block        |

The demo photos are soft colour blurs, not real photos. Chat times (18:38 to 20:15) don't match
the 09:41 status bar; Apple doesn't mind.

**Uploading them** (one step at a time):

1. Open the folder: in Finder, go to `Developer/GitHub/flatmates-mobile/docs/app-store-screenshots`.
2. Go to appstoreconnect.apple.com and sign in.
3. Click **Apps**, then **Flatmates Malta**.
4. In the left column under **iOS App**, click the version (**1.0 Prepare for Submission**).
5. Scroll to **Previews and Screenshots**. Make sure the **iPhone** tab is selected and the size
   shown is **6.9" Display**.
6. In Finder, select all six files (click `01-matches.png`, then Shift-click `06-safety.png`) and
   drag them onto the screenshot box.
7. Wait until all six have finished uploading. If they aren't in the order above, drag them
   into order.
8. Click **Save** at the top right.

## The listing

**Web addresses** (text for the pages is in [legal/](legal/), to paste into WordPress):

- Support URL: https://jeffbuttigieg.com/flatmates-malta/
- Privacy policy URL: https://jeffbuttigieg.com/flatmates-malta/privacy/
- Terms of use: https://jeffbuttigieg.com/flatmates-malta/terms/

**Name** (30 characters max): Flatmates Malta

**Subtitle** (30 max): Find your flatmate in Malta

**Category:** Lifestyle. Second category: Social Networking.

**Promotional text** (170 max, can be changed any time without a new build):

> Answer a few questions about how you live and see who fits. Whether you need a room or have one to fill, match with people you'd actually get on with.

**Keywords** (100 max, comma-separated, no spaces after commas; the name is already searched, so it's left out):

```
roommate,room,rent,flatshare,housemate,apartment,Sliema,Gzira,St Julians,Valletta,Msida,expat
```

**Description** (4,000 max):

> Moving to Malta, or looking for someone to share with? Flatmates Malta matches you with people you'd actually want to live with.
>
> HOW IT WORKS
> • Tell us about you: your budget, the areas you like, when you want to move, and how you live: tidiness, guests, pets, smoking, working from home.
> • See who fits: everyone shows how well you match and what you have in common.
> • Say Interested. When they say it too, it's a match and you can chat.
>
> LOOKING FOR A ROOM
> • See rooms from hosts in your areas and budget first.
> • Found someone you'd like to flat-hunt with? Link up as roomies and look for a third person together, or fill the room in a flat you already have.
> • Start a group chat with your roomie and a third person.
>
> HAVE A ROOM TO FILL
> • Your room goes in front of people looking in your area and budget.
> • Your address and room photos stay private until you share them in chat.
>
> MORE THAN A LISTING
> • Interests, from food and drink to gaming, sports and wellness.
> • Your anthem and top artists, with previews from Apple Music.
> • Share flats you find and suggest a meet-up, all in the chat.
>
> SAFE BY DESIGN
> • Photos stay blurred until you match.
> • Hosts can't ask for a deposit or money before you've seen the room in person: those messages are blocked.
> • Report or block anyone in a tap. Our team reviews every report.
> • Your surname and email are never shown.
>
> FREE TO START
> Signing up, building your profile and seeing who fits you is free. A one-off 3-month pass lets you see your matches and chat (€4.99 for people looking for a room, €9.99 for hosts). It doesn't renew: you pay once.
>
> For adults 18 and over.

**What's New** (not shown on a first release).

**Copyright:** 2026 Jeff Buttigieg

## App Privacy (the "nutrition label")

App Store Connect → App Privacy. Answers based on what the app and its services store today.
**Tracking:** No. The app doesn't track people across other companies' apps or websites, and has no ads or analytics.

| Data type                                                                     | Collected | Linked to the person | Used for                    |
| ----------------------------------------------------------------------------- | --------- | -------------------- | --------------------------- |
| Contact info: Email address                                                   | Yes       | Yes                  | App functionality (sign-in) |
| Contact info: Name (first name)                                               | Yes       | Yes                  | App functionality           |
| User content: Photos                                                          | Yes       | Yes                  | App functionality           |
| User content: Other user content (profile answers, bio, interests, music)     | Yes       | Yes                  | App functionality           |
| User content: Emails or text messages (chat messages)                         | Yes       | Yes                  | App functionality           |
| User content: Customer support (reports you send)                             | Yes       | Yes                  | App functionality           |
| Identifiers: User ID                                                          | Yes       | Yes                  | App functionality           |
| Purchases: Purchase history                                                   | Yes       | Yes                  | App functionality           |
| Other data: date of birth, gender, nationality, languages                     | Yes       | Yes                  | App functionality           |
| Location, contacts, browsing, health, financial info, diagnostics, usage data | No        |                      |                             |

Notes:

- "Areas you'd like to live in" are choices, not your phone's location, so they don't count as location data.
- RevenueCat (payments) and Apple handle the purchase; card details never reach the app.

## Age rating

App Store Connect → App Information → Age Ratings. The app is for adults only.

- User-generated content: **Yes**. Messaging and chat: **Yes**.
- Violence, sexual content, profanity, gambling, alcohol and drugs, horror: **None**.
- Unrestricted web access: **No**.
- Age restriction in the app: **Yes**, 18 and over (date of birth is checked when you sign up).

Expected result: **18+**.

## App Review information

**Sign-in required:** Yes. Username: the review account's email. Password: the one you chose when you created it.

**Setting up the review account** (item 5, once, about 10 minutes). The reviewer signs in as "Alex", who is looking
for a room, has a free seeker pass for a year, is matched with Giulia (a test host nobody can sign in as) and
already has a short chat with her. The script that sets this up is `supabase/seed/review-account.sql`.

1. On your iPhone, open Flatmates Malta. Tap **Account** (top right), then **Sign out**.
2. Tap **Get started**, pick **I'm looking for a flat with others**, and answer the questions with anything:
   the script replaces your answers with Alex's profile.
3. On **Save your profile**, type a new email address you can read, such as your own email with `+review`
   just before the `@` (it arrives in your normal inbox). Make up a password and keep it somewhere safe:
   Apple needs it. Tap **Create account**.
4. Type the 6-digit code from the email and tap **Confirm**.
5. On your Mac, open `supabase/seed/review-account.sql`. On the line starting with `review_email`, replace
   the capital-letter placeholder with that email (keep the quotes). Copy the whole file.
6. In the Supabase dashboard, open **SQL Editor**, paste, and press **Run**. One row with `matched` = true and
   `messages` = 4 means it worked.
7. In the app, tap **Account** → **Sign out**, then **I already have an account**, and sign in with the review
   email and password. You should see Giulia among your matches, the chat under **Messages** (top left),
   and no request to pay.
8. In App Store Connect, under **App Review Information**, tick **Sign-in required** and enter the email and
   password. Then sign out of the app and sign back in to your own account.

If the reviewer skips or blocks Giulia, run the script again: it puts the match and the chat back. Don't run
`remove-test-people.sql` while the app is in review: it deletes Giulia.

**Notes for the reviewer** (paste into the Notes field):

> Flatmates Malta matches people looking for a room in Malta with each other and with people who have a room to fill.
>
> The review account is a person looking for a room. It already has a seeker pass and is matched with Giulia, a host, so you can open Messages (top left) and chat with her. Giulia is a test account, so your messages don't reach a real person.
>
> In-app purchases: the Seeker pass and Host pass are one-off, non-renewing 3-month passes. A pass is saved to the person's account on our server, so it comes back after signing in on another device (no separate Restore button is needed).
>
> Safety: people can report or block anyone from a chat (••• at the top right, or long-press a message). Blocking hides both people from each other and closes the chat. Hosts can't send messages asking for a deposit or money before a viewing: those are hidden automatically.
>
> Deleting your account: Account → Delete account.
>
> Sign in with Apple and Google are both offered.

**Contact information:** Jeff's name, phone and email (entered in App Store Connect only).

## Already done

- Privacy policy, terms of use and support pages are live on jeffbuttigieg.com (9 Dec 2026): https://jeffbuttigieg.com/flatmates-malta/ (support), …/privacy/ and …/terms/. Made from docs/legal/ in the site's theme. The app links to them on the sign-up screen and in Account.
- Push notifications for messages, Interested and matches, with on/off switches in Account (tested on Jeff's iPhone with build 6, 9 Dec 2026; see push-setup.md).
- Sign in with Apple is offered next to Google (required when another social login is offered).
- Delete account in the app (required since 2022).
- Report and block, and a filter on money requests (guideline 1.2 for chatting with strangers).
- Encryption declaration: `ITSAppUsesNonExemptEncryption` is false, so no export questions on each build.
- Pass screens promise only what the app does; the unfinished "Find an agent" button was removed.
- No microphone, camera, location or tracking permissions requested. Only the photo library, for profile photos.
