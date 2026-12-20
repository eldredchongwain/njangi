# Njangi

A free, mobile-first web app for running a njangi **together**. Members sign in, and every contribution and payout needs a second person to confirm it. The draw can't be rigged, and the group's history can't be edited. It's part of the Cameroon low-cost apps series.

| Path | What it is |
|---|---|
| `/` (`index.html`) | **Njangi**: the multi-user app (Supabase backend) |
| `/#view/<token>` | Read-only page for members. No sign-in, no phone numbers |
| `/lite/` | **Njangi Lite**: the original single-phone book-keeper tool. Works offline, no account |

## How trust works

| Risk | What the app does |
|---|---|
| The treasurer fakes or hides payments | A member says "I paid" (with the MoMo/OM transaction ID and an optional screenshot), and an officer confirms it. If an officer records a payment, the member must confirm it. Nobody can confirm their own entry, and either side can dispute it. |
| The pot goes to the wrong person, or never arrives | The handover is recorded, then approved by a **different** person (not the recorder, not the beneficiary), and finally the beneficiary taps "I received it". If the pot is handed over before everyone has paid, a written reason is required and shown to all. |
| The order gets rigged | The server shuffles the order **once**, at random, and records it. It can't be redrawn, not even by the president. Groups that agree an order instead can enter it, and everyone sees it was agreed rather than drawn. |
| History gets rewritten | Every action goes into an append-only ledger. The database refuses edits and deletions, even from its owner. Mistakes are fixed with a new "cancel entry" record that gives a reason. |
| Someone takes the pot early, then stops paying | Groups can require a guarantor who must accept, a deposit to join, fines for late payment and absence, and an opt-in **track record** that follows a member across groups. |
| "I never agreed to that" | Every member accepts the group rules in the app. Whenever the rules change, everyone has to accept the new version before the draw. |
| Members can't check anything | A read-only link shows the current round, who has paid and the schedule, with no sign-in. Live updates push changes to everyone who has the app open. |

Every rule is enforced **in the database**, through `security definer` functions with row-level security, so it can't be bypassed by editing the web page. Clients can only read their own groups. Every write goes through a function that checks who you are and what your role is.

## Features

- Sign in with a one-time code by email. Phone/SMS is ready but switched off until an SMS provider is connected.
- Create a group as a **rotation** or **bidding** njangi (in bidding, the highest bid takes the pot early and the bid goes into the group fund).
- Invite people by code, link or WhatsApp. You can also pre-add someone by phone number; they're approved automatically when they sign in with it.
- Roles: president, treasurer, member. The president can hand over the presidency.
- Rounds: "I paid" / record / confirm / dispute / cancel, late fines added automatically, WhatsApp reminders and round summaries.
- Pot handover: record, then approve, then the beneficiary confirms receipt. Then the next cycle starts.
- **Group fund** (fines, bids, loan interest): meetings with attendance and absence fines, and loans from the fund (request → officer approves → given out → borrower confirms → repayments confirmed by both sides).
- History tab: a readable sentence for every action, which you can copy out.
- English and French. Installable as an app (PWA) that loads even on a weak connection.

## Setup

The backend lives in the Supabase project **BayamShop** (`tkgeuzmchtypmmpbyjkx`). Every Njangi table, function and bucket starts with `nj_`, so it doesn't touch BayamShop's data. The two apps do share one sign-in user list.

1. **Database**: apply `supabase/migrations/001…005` in order (already applied to the BayamShop project).
2. **Email code**: by default, Supabase emails contain a sign-in *link*. To show a 6-digit code as well, go to Authentication → Emails → "Magic Link" template and add `{{ .Token }}`, for example `Your Njangi code: {{ .Token }}`. Both the link and the code work in the app.
3. **Redirect URL**: go to Authentication → URL Configuration and add your site address (for example `https://eldredchongwain.github.io/njangi/`) to *Redirect URLs*. Set it as the *Site URL* too if BayamShop doesn't use that field.
4. **Hosting**: GitHub Pages (Settings → Pages → `main` / root), or any static host. On a free GitHub plan, Pages needs the repo to be public. Every file here is safe to publish: `config.js` holds only the *publishable* key.
5. **Email volume**: Supabase's built-in email sender is rate-limited and meant for testing. Before a real launch, connect your own SMTP service under Authentication → Emails → SMTP.

### Phone sign-in (later)

Connect an SMS provider (Twilio, MessageBird, Vonage or Textlocal) under Authentication → Providers → Phone, then set `phoneAuth: true` in `config.js`. Each code is a paid SMS, but people stay signed in, so it's roughly one code per person per device.

### Payments (later)

The app records payments made outside it and has them confirmed by both sides. To have payments **proven automatically**:

1. Sign up with a **licensed** payment aggregator for MTN MoMo and Orange Money collections in Cameroon. In the CEMAC zone, holding other people's money is regulated, so the app should never hold funds itself. Get legal advice before launch.
2. Deploy `supabase/functions/nj-payment-webhook` (with JWT verification off; the function checks its own signature) and set the secret `NJ_WEBHOOK_SECRET`.
3. Adapt `parse()` and `verify()` in that function to the aggregator's callback format. Then set `payments: true` in `config.js` and add a "Pay with MoMo" button that starts a collection, with the Njangi payment id as the external reference.

When a callback succeeds, the payment is marked settled with a "provider" tick and logged in the history. Until the secret is set, the webhook refuses every call.

## Files

```
index.html                 multi-user app (vanilla JS + supabase-js from jsDelivr)
config.js                  Supabase URL + publishable key, feature switches
manifest.webmanifest, sw.js, icon.svg
lite/                      original offline single-phone version
supabase/migrations/       001 tables & helpers · 002 actions/rules · 003 security, storage, realtime · 004 lockdown · 005 small groups
supabase/functions/nj-payment-webhook/   payment-provider callback (off until configured)
```
