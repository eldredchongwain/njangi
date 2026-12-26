# NjangiKwat

> Called **Njangi** until December 2026. These keep the old name on purpose: the `nj_` database objects, the Android/iOS app ID `com.eldredchongwain.njangi` (changing it would make a different app), notification tags and this repo.

A free, mobile-first web app for running a njangi **together**. Members sign in, and every contribution and payout needs a second person to confirm it. The draw can't be rigged, and the group's history can't be edited. It's part of the Cameroon low-cost apps series.

| Path | What it is |
|---|---|
| `/` (`index.html`) | **NjangiKwat**: the multi-user app (Supabase backend) |
| `/#view/<token>` | Read-only page for members. No sign-in, no phone numbers |
| `/lite/` | **NjangiKwat Lite**: the original single-phone book-keeper tool. Works offline, no account |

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

**Running a njangi**
- Sign in with a one-time code by email. Phone and WhatsApp codes are ready but switched off until an SMS provider is connected.
- **Rotation** or **bidding** groups, in **FCFA, CAD, EUR, USD or GBP** (one currency per group, for diaspora njangis too).
- **Hands:** a member can hold 1 to 5 shares. They pay that many contributions and receive that many pots. The draw gives them one turn per hand.
- Invite by code, link or WhatsApp. You can also pre-add someone by phone number, and they're approved automatically when they sign in with it.
- Rounds: "I paid" / record / confirm / dispute / cancel, with an optional MoMo/OM transaction ID and screenshot, late fines added automatically, WhatsApp reminders and round summaries.
- Pot handover: record → approve (by a different person) → the beneficiary confirms receipt.
- **Hosting (optional):** groups that host a gathering on payout day tick "This njangi has hosting" and set a token. Every member except the beneficiary adds it to their contribution, and it goes to the beneficiary with the pot, shown separately. Groups without hosting never see it.
- **Posts of responsibility:** president, vice-president, treasurer, secretary and auditor/censor, plus a custom title per member (e.g. "Chief host"). Each group chooses before the draw whether the **president appoints** posts or **members elect** them by vote. In elect mode, a passed vote applies the post automatically.

  | Post | Can do |
  |---|---|
  | President | Everything, including handing over the presidency |
  | Vice-president | Acts for the president: draw, new cycle, appointing other posts; handles money |
  | Treasurer | Records payments and handovers, settings, invitations |
  | Auditor / censor | Second-person confirmations of payments and handovers (can't record payouts) |
  | Secretary | Meetings: planning, attendance, minutes (no money) |
  | Custom title | A name only, with no extra powers |

**Money beyond the rotation**
- **Social fund** for deaths, births, illness and other life events. Contributions are confirmed by both sides. Payouts need a second person's approval, and the person helped confirms they received the money.
- **Group fund** (fines, bids, loan interest) and **loans** from it (request → approve → give out → borrower confirms → repayments confirmed by both sides).
- **Meetings:** plan them with a rotating host, place and agenda; members can add what they'll bring; attendance is recorded with absence fines, and you mark each fine paid when it's collected.

**Trust and transparency**
- **Votes:** one member, one vote. A question passes once more than half of all members vote yes. After the deadline, the majority wins if at least half of members voted.
- **Statements:** each member gets a statement they can print or save as PDF, or download as CSV.
- **Dashboard:** totals, on-time rate and what's outstanding, plus a printable group report and a CSV export.
- History of every action, which can't be edited, and a read-only link for members.

**On the phone**
- English, French and **Cameroonian Pidgin**.
- **App lock:** a PIN on this device, asked when the app opens and after 5 minutes in the background.
- **Weak connection mode:** the last saved copy is shown offline, and actions taken offline are queued and sent when the connection returns.
- **Reminders:** a daily server job (09:00 Cameroon time) sends push notifications and, optionally, emails for contributions due in 2 days, due today, and 2 or 7 days late, plus "N items waiting for your confirmation".
- **Android and iOS apps** built from the same code (see below).

## Setup

The backend lives in the Supabase project **BayamShop** (`tkgeuzmchtypmmpbyjkx`). Every NjangiKwat table, function and bucket starts with `nj_`, so it doesn't touch BayamShop's data. The two apps do share one sign-in user list.

1. **Database**: apply `supabase/migrations/001…015` in order (already applied to the BayamShop project). For 007, first create the Vault secrets listed at its top.
2. **Email code**: by default, Supabase emails contain a sign-in *link*. To show a 6-digit code as well, go to Authentication → Emails → "Magic Link" template and add `{{ .Token }}`, for example `Your NjangiKwat code: {{ .Token }}`. Both the link and the code work in the app.
3. **Redirect URL**: go to Authentication → URL Configuration and add your site address (for example `https://njangikwat.ayongnestudio.com/`) to *Redirect URLs*. Set it as the *Site URL* too if BayamShop doesn't use that field.
4. **Hosting**: GitHub Pages (Settings → Pages → `main` / root), or any static host. On a free GitHub plan, Pages needs the repo to be public. Every file here is safe to publish: `config.js` holds only the *publishable* key.
5. **Email volume**: Supabase's built-in email sender is rate-limited and meant for testing. Before a real launch, connect your own SMTP service under Authentication → Emails → SMTP.

### Reminders

- **Push notifications** work now. Each person taps "Turn on reminders" on their profile page. The push keys and the scheduler's password are stored in Supabase Vault (`nj_*` secrets), never in this repo.
- **Email reminders** (optional): create an API key in Brevo (SMTP & API → API keys), then add two Edge Function secrets in Supabase (Edge Functions → Secrets): `BREVO_API_KEY` (the key) and `BREVO_SENDER` (your verified sender address).
- The schedule is the `nj-daily-reminders` pg_cron job, which calls the `nj-reminders` edge function.

### Mobile apps (Capacitor)

- **Android:** every push to `main` runs the "Android app" GitHub Action. Open the repo's **Actions** tab, choose the latest run, and download **njangi-android-debug** (an `.apk` you can install on an Android phone for testing). To publish on Google Play, you need a developer account ($25 one-time) and a signed release build.
- **iOS:** the "iOS app (check)" Action checks that the project builds. Publishing needs an Apple Developer account ($99/year) and signing in Xcode on a Mac, or a paid cloud build service.
- In the store apps, sign-in uses the 6-digit code. Native push needs Firebase (Android) and APNs (iOS) keys, which are the next step after the developer accounts. Until then, the apps get email reminders.
- Local build: Node 24+, then `npm install && npm run android && npx cap open android`.

### Phone sign-in (later)

Connect an SMS provider (Twilio, MessageBird, Vonage or Textlocal) under Authentication → Providers → Phone, then set `phoneAuth: true` in `config.js`. Each code is a paid SMS, but people stay signed in, so it's roughly one code per person per device.

### Payments (later)

The app records payments made outside it and has them confirmed by both sides. To have payments **proven automatically**:

1. Sign up with a **licensed** payment aggregator for MTN MoMo and Orange Money collections in Cameroon. In the CEMAC zone, holding other people's money is regulated, so the app should never hold funds itself. Get legal advice before launch.
2. Deploy `supabase/functions/nj-payment-webhook` (with JWT verification off; the function checks its own signature) and set the secret `NJ_WEBHOOK_SECRET`.
3. Adapt `parse()` and `verify()` in that function to the aggregator's callback format. Then set `payments: true` in `config.js` and add a "Pay with MoMo" button that starts a collection, with the NjangiKwat payment id as the external reference.

When a callback succeeds, the payment is marked settled with a "provider" tick and logged in the history. Until the secret is set, the webhook refuses every call.

## Files

```
index.html, app.js         multi-user app (vanilla JS)
i18n.js                    English, French and Pidgin text
vendor/                    supabase-js (local copy, so the app opens offline)
config.js                  Supabase URL + publishable key, push public key, feature switches
capacitor.config.json, package.json, scripts/, assets/   iOS/Android app packaging
.github/workflows/         Android build (every push) and iOS check (manual)
manifest.webmanifest, sw.js, icon.svg
lite/                      original offline single-phone version
supabase/migrations/       001 tables · 002 rules · 003 security · 004 lockdown · 005 small groups · 006 features · 007 reminder schedule · 008 hosting & posts
supabase/functions/nj-reminders/         daily push + email reminders (deployed)
supabase/functions/nj-payment-start/     starts a MoMo/OM collection (off until configured)
supabase/functions/nj-payment-webhook/   payment-provider callback (off until configured)
```

## Loans, minutes and group decisions (migration 009)

- **Loan interest per contribution period.** Each group sets a rate (for example 5%). It is charged on what is still owed of the loan, at every contribution deadline (weekly, every 2 weeks or monthly, the same rhythm as contributions). Repayments pay interest and late fees first, then the loan amount. A late fee can apply at each deadline after the loan's due date. Loans made before 009 keep their one-off rate.
- **Loan limit and guarantors.** Optional limit as a multiple of what the member has contributed; one loan per member at a time; an optional guarantor who must accept before officers can approve.
- **Money rules change by vote after the start:** loan interest, loan late fee, loan limit, contribution late fine, grace days, absence fine.
- **Late contributions:** a grace period in days before the late fine applies.
- **Membership by vote** (optional, per group), **replacing a member** who leaves mid-cycle (the new person takes the seat and turn), and **swapping turns** in an emergency (the other member must vote yes).
- **Sharing out the fund** (interest, fines) by hands or by contributions, after a vote; each member confirms receipt.
- **Minutes:** notes, decisions and action items; the secretary signs (locks) them; adopted when more than half of members approve; printable.
- **Terms of use and privacy notice** (`#terms`, `#privacy`), accepted once by every user. Printed statements, reports and minutes carry a "private to the group" mark.
- Interest is added when a group is opened and every night by the reminders job.

## Savings (migration 010)

- Optional per group ("Members save"). Members save **any amount**; each saving is confirmed by two people. A **Savings** tab shows each member's balance, all savings and the cash in the box.
- Savings are part of the group's cash, so **loans are given from them**. The **loan limit** is a multiple of the borrower's own savings (and never more than the cash in the box).
- **Withdrawals** need a group vote, and are refused while the member has a loan in progress or guarantees one. An officer hands the money over and the member confirms receipt.
- **Year-end share-out** (after a vote, with all loans repaid): everyone gets their savings back, and what the group earned (interest, fines) is shared by **amount × time saved** (amount × days since the last share-out).
- A member with savings cannot be replaced until their savings are withdrawn. The ordinary fund share-out can never hand out members' savings.

## Postpone, leave and redraw (migration 011)

- **Postpone a round** (any member proposes, the group votes): move one round to a later date (it must stay before the next round), or move that round and all later rounds by the same number of days. Loan interest dates do not change.
- **Leave and settle up** (the member or an officer proposes, the group votes): only before the member has received the pot. They stop paying, their turn moves to the end of the cycle, and at that turn they get back what they paid in this cycle; the rest of that pot goes to the group fund. Not possible with a loan or guarantee in progress, savings left, or for the president.
- **Already received the pot?** They cannot leave: they keep paying, or an officer records the payment as paid by their **guarantor** or from their **deposit**.
- **Redraw the turns** (an officer proposes, the group votes): a new random order for everyone who has not received the pot yet; those who already received keep their place, and members who left stay last.

## Brand

Logo: the Toghu ring (`icon.svg`, PNG sizes for phones and app stores in `assets/`). Slogan: **Save together. Grow together.** (FR: *Épargnons ensemble, grandissons ensemble.*). Concepts in Figma: https://www.figma.com/design/sWIVJGi4xl3H5FtHp3Fv9I

## Account safety (migration 013)

- **WhatsApp sign-in codes** only go to the countries allowed in the admin panel (all countries by default), at most 3 per number per 10 minutes, 8 per day and 300 in total per hour (`nj-send-otp`, `nj_otp_log` stores only a hash of the number).
- **Your devices** (About you): every phone or computer signed in, with **Sign out of all other devices**. The top **Sign out** button now signs out this device only.
- **New-phone alert**: when an account signs in on a new device, the member's other devices get a push notification (`nj-device-alert`) and a banner on the home screen: "Not you? Sign out of all other devices".
- **Safety notice** on the sign-in page, the pay form and About you: NjangiKwat never asks you to send money, your PIN or a code.

## Admin panel (migration 014)

Only app admins (`nj_app_admins`; today the owner's account) see an **Admin** card in About you, opening `#admin`:
- **Show "Send code by WhatsApp" to everyone** (replaces the `phoneAuth` switch in config.js; `?wa=1` still works for testing).
- **Countries that can get WhatsApp codes**: all countries, or a list of country codes (checked again by `nj-send-otp`).
- **Usage**: people signed up, njangis, WhatsApp codes sent in the last hour and day.
- **Insights** (migration 015, admin only): totals across all njangis, never one group or person: people, members, njangis, money tracked by currency, on-time rate, pots handed over, cycles completed and renewed, loans, savings, where people are (from phone country codes), and month-by-month charts and table, with a CSV download.

## Search and link previews

- `index.html` has a search-friendly title and description, a canonical URL, Open Graph and Twitter tags (WhatsApp and social link previews use `og-image.png`, 1200×630), and schema.org data (WebApplication + Organization).
- A **How it works** section is written in plain HTML in `index.html`, so search engines can read it; the app translates it (EN/FR/Pidgin) and hides it once someone is signed in.
- `robots.txt` and `sitemap.xml` at the site root.

