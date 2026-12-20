# Njangi

A free, mobile-first web app that lets the person who keeps a njangi's book run it from one phone. It is the fourth app in the Cameroon low-cost apps series.

## What it does

- **Groups**: one phone can run several njangis. Each has a contribution in FCFA, a frequency (weekly, every 2 weeks or monthly), a first round date and a late fine.
- **Members and rotation**: you can paste the whole member list in one go ("Name, number" on each line). **Draw lots** shuffles the order with an animation and stays available until the first pot is handed over. You can also move people up or down.
- **Rounds**: each member can be marked as paid by MTN MoMo, Orange Money or cash. A late payment adds the group's fine automatically. The **rotation wheel** shows who has eaten, whose turn it is and who comes next, with the pot in the centre.
- **Pot handover**: one tap records the payout, with confetti. When a cycle ends, the next one starts on the following date.
- **WhatsApp**: one tap opens a polite reminder to anyone who hasn't paid, in English or French. Another tap shares the round summary (✅ / ⏳ for each member) with the group.
- **On-time streaks** ("4× on time") add some friendly peer pressure.
- **Bilingual**: switch between English and French in one tap. The app defaults to the phone's language.
- **Backup and restore**: copy the backup text, send it to yourself on WhatsApp, and paste it in again on any phone.
- **Works offline** and can be installed to the home screen as a PWA.

## How it runs

The whole app is plain HTML, CSS and JavaScript: no framework, no build step, no backend and no running costs.

| File | Purpose |
|---|---|
| `index.html` | The whole app (UI, logic, EN/FR strings) |
| `manifest.webmanifest` | Lets people install it to the home screen |
| `sw.js` | Offline cache |
| `icon.svg` | App icon |

Data stays in the browser's `localStorage` on the phone (key `njangi.v1`). When the app is opened inside Claude, it also syncs privately to the owner's Claude account.

### Deploy free on GitHub Pages

1. Push these files to the repo's `main` branch.
2. Go to Settings → Pages → Deploy from a branch → `main` / root.
3. Open `https://<user>.github.io/<repo>/` on a phone, then choose **Add to Home screen**.

### Run locally

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

## Roadmap ideas

- Shared view, so members can check the round status read-only (needs a small backend such as Supabase)
- MTN MoMo and Orange Money payment APIs, so contributions are confirmed automatically
- Bidding njangi (members bid for an earlier turn), savings-only njangi and loan njangi variants
- WhatsApp bot that sends reminders automatically (could share infrastructure with Kwat Pulse)
- Pidgin language option
