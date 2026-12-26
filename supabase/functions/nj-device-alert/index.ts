// NjangiKwat: tells a member on their other phones when their account is signed in on a new phone.
//
// The app calls this right after nj_register_device says the device is new. We take the member from their
// own sign-in token (so nobody can alert someone else), claim the alert once for a device first seen in the
// last 10 minutes, and send a push notification to the member's other devices.
// Push keys are read from Supabase Vault (nj_* secrets) via nj_server_secrets(), as for the daily reminders.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.120.0";
import webpush from "npm:web-push@3.6.7";

const env = (k: string) => Deno.env.get(k) ?? "";
const admin = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (status: number, body: unknown) => Response.json(body, { status, headers: cors });

const TXT: Record<string, (label: string) => string> = {
  en: (l) => `Your NjangiKwat account was just signed in on ${l}. Not you? Open NjangiKwat > About you > Sign out of all other devices.`,
  fr: (l) => `Ton compte NjangiKwat vient d’être connecté sur ${l}. Ce n’est pas toi ? Ouvre NjangiKwat > À propos de toi > Déconnecter les autres appareils.`,
  pcm: (l) => `Somebody just sign in for ya NjangiKwat account for ${l}. No be you? Open NjangiKwat > About you > Sign out for all other phones.`,
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply(405, { error: "Method not allowed" });
  const jwt = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: who, error: authErr } = await admin.auth.getUser(jwt);
  if (authErr || !who?.user) return reply(401, { error: "Not signed in" });
  const { device } = await req.json().catch(() => ({}));
  if (typeof device !== "string" || device.length < 8 || device.length > 64) return reply(400, { error: "Bad device" });

  const { data: claim, error } = await admin.rpc("nj_device_alert_claim", { p_user: who.user.id, p_device: device });
  if (error) return reply(500, { error: error.message });
  if (!claim) return reply(200, { sent: 0 });

  const { data: sec } = await admin.rpc("nj_server_secrets");
  const V = (sec ?? {}) as Record<string, string>;
  if (!V.nj_vapid_public || !V.nj_vapid_private || claim.push === false) return reply(200, { sent: 0 });
  webpush.setVapidDetails(V.nj_vapid_subject || "mailto:admin@example.com", V.nj_vapid_public, V.nj_vapid_private);

  const lang = TXT[claim.lang] ? claim.lang : "en";
  const body = TXT[lang](claim.label || (lang === "fr" ? "un nouvel appareil" : "a new device"));
  let sent = 0;
  for (const s of claim.subs ?? []) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify({ title: "NjangiKwat", body, tag: "njangi-new-device", url: "./#me" }));
      sent++;
    } catch (e: any) {
      if (e?.statusCode === 404 || e?.statusCode === 410) await admin.rpc("nj_push_gone", { p_endpoint: s.endpoint });
    }
  }
  return reply(200, { sent });
});
