// NjangiKwat daily reminders: push notifications and emails.
// Called once a day by a pg_cron job with the x-cron-secret header.
//  - due in 2 days, due today, 2 and 7 days late (for members who have not paid)
//  - "N things waiting for your confirmation"
// Push keys and the cron secret are read from Supabase Vault (nj_* secrets) via nj_server_secrets().
// Email needs the BREVO_API_KEY function secret (+ BREVO_SENDER); without it, only push is sent.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.120.0";
import webpush from "npm:web-push@3.6.7";

const env = (k: string) => Deno.env.get(k) ?? "";
const admin = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
const SITE = env("NJ_SITE_URL") || "https://njangikwat.ayongnestudio.com/";

type Item = { kind: string; group: string; group_id: string; round?: number; due?: string; amount?: number; currency?: string; count?: number };
const CUR: Record<string, string> = { XAF: "FCFA", CAD: "CAD", EUR: "€", USD: "US$", GBP: "£" };
const money = (n = 0, c = "XAF") => (c === "XAF" || c === "CAD") ? `${n.toLocaleString("fr-FR")} ${CUR[c]}` : `${CUR[c] ?? c} ${n.toLocaleString("en-GB")}`;

const TXT: Record<string, Record<string, (i: Item) => string>> = {
  en: { due_soon: i => `${i.group}: your ${money(i.amount, i.currency)} for round ${i.round} is due in 2 days.`, due_today: i => `${i.group}: your ${money(i.amount, i.currency)} for round ${i.round} is due today.`, late: i => `${i.group}: your round ${i.round} contribution (${money(i.amount, i.currency)}) is late.`, confirm: i => `${i.group}: ${i.count} item(s) are waiting for your confirmation.` },
  fr: { due_soon: i => `${i.group} : ta cotisation de ${money(i.amount, i.currency)} (tour ${i.round}) est due dans 2 jours.`, due_today: i => `${i.group} : ta cotisation de ${money(i.amount, i.currency)} (tour ${i.round}) est due aujourd’hui.`, late: i => `${i.group} : ta cotisation du tour ${i.round} (${money(i.amount, i.currency)}) est en retard.`, confirm: i => `${i.group} : ${i.count} élément(s) attendent ta confirmation.` },
  pcm: { due_soon: i => `${i.group}: ya ${money(i.amount, i.currency)} for turn ${i.round} go reach in 2 days.`, due_today: i => `${i.group}: ya ${money(i.amount, i.currency)} for turn ${i.round} na today.`, late: i => `${i.group}: ya contribution for turn ${i.round} (${money(i.amount, i.currency)}) don late.`, confirm: i => `${i.group}: ${i.count} thing(s) di wait for you confirm.` },
};
const SUBJ: Record<string, string> = { en: "NjangiKwat reminder", fr: "Rappel NjangiKwat", pcm: "NjangiKwat reminder" };
const OPEN: Record<string, string> = { en: "Open NjangiKwat", fr: "Ouvrir NjangiKwat", pcm: "Open NjangiKwat" };
const escHtml = (s: string) => s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

async function sendEmail(to: string, name: string, lang: string, lines: string[]) {
  const key = env("BREVO_API_KEY"); if (!key || !to) return false;
  const html = `<p>${escHtml(name || "")}</p><ul>${lines.map(l => `<li>${escHtml(l)}</li>`).join("")}</ul><p><a href="${SITE}">${OPEN[lang] ?? OPEN.en}</a></p>`;
  const r = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST", headers: { "api-key": key, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ sender: { name: "NjangiKwat", email: env("BREVO_SENDER") }, to: [{ email: to, name }], subject: SUBJ[lang] ?? SUBJ.en, htmlContent: html, textContent: lines.join("\n") + "\n\n" + SITE }),
  });
  return r.ok;
}

Deno.serve(async (req) => {
  const { data: sec } = await admin.rpc("nj_server_secrets");
  const V = (sec ?? {}) as Record<string, string>;
  if (!V.nj_cron_secret || req.headers.get("x-cron-secret") !== V.nj_cron_secret) return new Response("Unauthorized", { status: 401 });
  const pushOn = !!(V.nj_vapid_public && V.nj_vapid_private);
  if (pushOn) webpush.setVapidDetails(V.nj_vapid_subject || "mailto:admin@example.com", V.nj_vapid_public, V.nj_vapid_private);
  const { data, error } = await admin.rpc("nj_reminder_batch");
  if (error) return Response.json({ error: error.message }, { status: 500 });
  let pushes = 0, emails = 0, gone = 0;
  for (const u of (data ?? []) as any[]) {
    const lang = TXT[u.lang] ? u.lang : "en";
    const lines = (u.items as Item[]).map(i => (TXT[lang][i.kind] ?? TXT.en[i.kind])(i));
    const firstGroup = (u.items as Item[])[0]?.group_id;
    if (pushOn && u.notify_push) {
      for (const s of u.subs ?? []) {
        try {
          await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
            JSON.stringify({ title: "NjangiKwat", body: lines.join("\n"), tag: "njangi-daily", url: firstGroup ? `./#g/${firstGroup}/round` : "./" }));
          pushes++;
        } catch (e: any) {
          if (e?.statusCode === 404 || e?.statusCode === 410) { await admin.rpc("nj_push_gone", { p_endpoint: s.endpoint }); gone++; }
        }
      }
    }
    if (u.notify_email && await sendEmail(u.email, u.full_name, lang, lines)) emails++;
  }
  return Response.json({ users: (data ?? []).length, pushes, emails, gone });
});
