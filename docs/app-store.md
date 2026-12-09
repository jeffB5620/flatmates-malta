# App Store submission: Flatmates Malta

Everything App Store Connect asks for before the first release, with the text ready to paste.
App: **Flatmates Malta**, bundle ID `com.jeffbuttigieg.flatmates`, version 1.0.0.

## Still to do before submitting

| #   | What                                                                                                       | Who                                              | Why                                                                                                                                    |
| --- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **Privacy policy page** on a public web address                                                            | Jeff decides where; Claude drafts                | Required for every app. The app also tells people they agree to it when they sign up.                                                  |
| 2   | **Terms of use page**, including "no tolerance for objectionable content or abusive users"                 | Jeff decides where; Claude drafts                | Apple requires this for apps where people chat with strangers (guideline 1.2).                                                         |
| 3   | Links to both pages in the app: on the sign-up screen and on Account                                       | Claude                                           | The sign-up screen mentions them but doesn't link to them yet.                                                                         |
| 4   | **Support web address** with a way to contact you (an email address is enough)                             | Jeff                                             | Required field. It can be the same site as the privacy policy.                                                                         |
| 5   | **A review account** for Apple: a seeker with a pass, already matched with someone, with a chat to look at | Claude sets it up in the database; Jeff approves | Reviewers must be able to see the paid features without paying.                                                                        |
| 6   | Fix the pass screen wording: it says "form a group of up to 4" and "an optional Boost"                     | Claude                                           | Groups are now three people (two roomies and a third), and Boost isn't for sale. Apple rejects apps that promise things you can't get. |
| 7   | **Screenshots**, 6.9-inch iPhone (1320 × 2868), 3 to 10 of them                                            | Claude takes them in the simulator               | Required. One set is enough: Apple scales them for smaller iPhones.                                                                    |
| 8   | Paid Apps agreement active, with bank and tax details                                                      | Jeff (App Store Connect → Business)              | The passes can't be sold without it. See payments-setup.md.                                                                            |
| 9   | Both passes attached to the version under **In-App Purchases**, each with a review screenshot              | Jeff, with screenshots from Claude               | First-time in-app purchases are reviewed together with the app.                                                                        |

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

**Sign-in required:** Yes. Username and password: the review account from item 5.

**Notes for the reviewer** (paste into the Notes field):

> Flatmates Malta matches people looking for a room in Malta with each other and with people who have a room to fill.
>
> The review account is a person looking for a room. It already has a seeker pass and is matched with a host, so you can open Messages and chat. Chats go to a test account, not a real person.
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

- Sign in with Apple is offered next to Google (required when another social login is offered).
- Delete account in the app (required since 2022).
- Report and block, and a filter on money requests (guideline 1.2 for chatting with strangers).
- Encryption declaration: `ITSAppUsesNonExemptEncryption` is false, so no export questions on each build.
- No microphone, camera, location or tracking permissions requested. Only the photo library, for profile photos.
