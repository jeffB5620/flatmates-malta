# Push notifications setup

The app sends a notification for:

| What happens                     | Who gets it                        | It says                                                               | Tapping it opens |
| -------------------------------- | ---------------------------------- | --------------------------------------------------------------------- | ---------------- |
| A chat message (one-to-one)      | The other person                   | **New message**: Giulia sent you a message.                           | That chat        |
| A message in a roomie group chat | Everyone else who joined the group | **Group chat**: Giulia sent a message to your group.                  | The group chat   |
| Someone says Interested          | The person they liked              | **Someone’s interested**: Giulia said Interested in you. Take a look. | Their profile    |
| Both said Interested             | Both people                        | **It’s a match!** You and Giulia both said Interested.                | Their profile    |

Only the first name is shown, never the message, so nothing private appears on a locked screen.
Nothing is sent if either person has blocked the other, or if the person switched that kind off in
Account → Notifications. A message hidden by the deposit rule isn't announced. Saying Interested
to the same person again within a week doesn't send the same notification twice.

How it works: the database decides who to tell (`supabase/migrations/20261214000000_push.sql`) and
puts the notification in a server-only table. It then asks the `send-push` Edge Function to send it
through Expo's push service. No password or key has to be set up for this: the request carries only
the notification's number, so nobody can use it to send their own text.
The app asks for permission after you finish signing up or sign in, never on first launch.

## 1. Expo (once, about 5 minutes)

Expo's push service delivers the notifications to iPhones. It needs a project and Apple's permission.

1. Open **Terminal** (press ⌘ Space, type `Terminal`, press Return).
2. Paste this and press Return:

   ```
   cd ~/Developer/GitHub/flatmates-mobile && npx eas-cli@latest init
   ```

   - If it asks which account, pick **jeffbuttigieg** (your own; IQ Card is under Top Notch Trading).
   - "Would you like to create a project for @jeffbuttigieg/flatmates-malta?" → press **Y**, then Return.
   - It adds a project id to `app.json`. Leave that change: Claude commits it with the next build.

3. Paste this and press Return:

   ```
   npx eas-cli@latest credentials -p ios
   ```

   Use the arrow keys and Return to choose:
   - Build profile: **production**
   - **Push Notifications: Manage your Apple Push Notifications Key**
   - **Set up a Push Key for this project**
   - "Do you want to log in to your Apple account?" → **Yes**. Type your Apple ID, your password and
     the 6-digit code yourself.
   - **Generate a new Apple Push Notifications service key** (if Apple says you have too many keys,
     choose an existing one instead).
   - When it shows the push key as set up, press Ctrl C to leave.

## 2. Supabase (once, about 3 minutes)

1. Go to **supabase.com/dashboard** → the Flatmates project → **SQL Editor** → **+ New query**.
2. In Finder, open `flatmates-mobile/supabase/migrations/20261214000000_push.sql` with TextEdit,
   press ⌘ A then ⌘ C, click into the SQL Editor and press ⌘ V.
3. Press **Run**. You should see "Success. No rows returned".
4. In Terminal, paste each line and press Return (the first opens your browser: click **Authorize**):

   ```
   npx supabase login
   ```

   ```
   npx supabase functions deploy send-push --no-verify-jwt --project-ref kohrxadgwrgdwtzfpcxo
   ```

5. Check: Supabase → **Edge Functions** lists **send-push**, and its **Verify JWT** setting is off.

No secrets to set. The function reads the service-role key from its own Supabase environment; it is
never in the app, in `.env` or in this repository.

## 3. A new TestFlight build

Push needs a new build (build 5). Tell Claude "Expo and Supabase are done" and it builds and uploads
it, as with builds 1 to 4. About 15 minutes later the **TestFlight** app on your iPhone offers the
update: tap **Update**.

## 4. Test on your iPhone

1. Open Flatmates Malta (build 5). If you were already signed in, go to **Account → Notifications**
   and tap **Turn on notifications**, then **Allow**. (New sign-ups get the question right after
   finishing their profile.)
2. **Message:** open your chat with a test person, then press the side button to lock the iPhone.
   In Supabase → SQL Editor, paste `supabase/seed/test-reply.sql` and press **Run**.
   Within a few seconds: "New message: Giulia sent you a message." Tap it: the chat opens.
3. **Match:** in the app, say **Interested** to a test person who hasn't said it to you yet (you get
   no match message). Lock the iPhone. Paste `supabase/seed/test-match.sql` and press **Run**.
   You get "It’s a match!". Tap it: their profile opens.
4. **Settings:** Account → Notifications → switch **Messages** off. Lock the iPhone and run
   `test-reply.sql` again: no notification. Switch it back on and run it again: it arrives.

While a chat is open on screen, a message for that chat doesn't pop up a banner (you can see it).

First full test passed on 9 Dec 2026 with build 6: message, match, tapping through and the switches.

### If nothing arrives

- Supabase → Table Editor → **push_tokens**: there should be a row for you after step 4.1. If not,
  Account → Notifications says whether notifications are off in the iPhone's Settings.
- Supabase → Table Editor → **push_outbox**: a row per notification. `sent_at` filled in means the
  Edge Function picked it up.
- Supabase → Edge Functions → **send-push** → **Logs**: Expo's answer for each notification.
