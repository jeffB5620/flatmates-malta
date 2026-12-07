# Sign-in setup

The app's sign-in code is done. It runs on demo accounts until the steps below are done.
All of this is in the app's own Supabase project (EU, Frankfurt), not Lovable Cloud.

## 1. Connect the app

Copy `.env.example` to `.env` and fill in `EXPO_PUBLIC_SUPABASE_URL` and
`EXPO_PUBLIC_SUPABASE_ANON_KEY` (Project settings → API). Never put the service-role key in `.env`.

## 2. Email and password

Authentication → Providers → Email: on, with "Confirm email" on.

The app asks for a 6-digit code instead of opening a link, so change two email templates
(Authentication → Email templates) to show the code:

- **Confirm signup**: replace the link with `Your code is {{ .Token }}`
- **Reset password**: replace the link with `Your code is {{ .Token }}`

Supabase won't let the templates be edited until a custom SMTP sender is connected
(Authentication → SMTP; its built-in sender also allows only a few emails an hour).

**Status (7 Dec 2026):** "Confirm email" is switched **off** for development, so new accounts work
without an email and password reset doesn't work yet. **Before launch:** connect an SMTP sender
(for example Resend, with a domain for the app), change both templates to `{{ .Token }}`, and switch
"Confirm email" back **on**.

## 3. Sign in with Apple

Authentication → Providers → Apple: on. Under "Client IDs" enter the app's bundle ID
(chosen at the development-build step). Native sign-in on iPhone needs no secret key.

Apple requires Sign in with Apple in any iOS app that offers Google sign-in.

## 4. Google

In Google Cloud console → Credentials, create OAuth client IDs:

- a **Web** client (its ID and secret go in Supabase → Providers → Google), and
- an **iOS** client for the app's bundle ID.

In Supabase → Providers → Google: on, Client IDs = the web client ID and the iOS client ID,
comma-separated, and turn on **Skip nonce checks** (Google's iOS sign-in adds a nonce the app can't see).

Put both IDs in `.env` (`EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`, `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`).
At the development-build step, add the Google config plugin to `app.json` with the iOS URL scheme
(`com.googleusercontent.apps.<…>`, the reversed iOS client ID). Google sign-in doesn't run in Expo Go.

## 5. Account deletion

Apple and Google require in-app account deletion. Deploy the edge function:

```
supabase functions deploy delete-account
```

It removes the person's photo files and their auth user; every table cascades from there.
