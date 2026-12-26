// NjangiKwat: Supabase "Send SMS" auth hook that delivers sign-in codes by WhatsApp.
//
// Supabase calls this function whenever someone asks for a phone sign-in code.
// We check the request really comes from Supabase (signed with the hook secret),
// then send the code through Twilio using the Meta-approved authentication
// template, so WhatsApp lets us message people who never wrote to us first.
//
// Secrets (Supabase > Edge Functions > Secrets), never in this file:
//   SEND_SMS_HOOK_SECRET  the "v1,whsec_..." secret shown when the hook is created
//   TWILIO_API_KEY        Twilio API key SID (SK...)
//   TWILIO_API_SECRET     that API key's secret
//   TWILIO_ACCOUNT_SID    Twilio account SID (AC...)
// Settings with defaults (may be overridden as secrets):
//   NJ_WA_FROM            WhatsApp sender number, e.g. +13266002566
//   NJ_WA_TEMPLATE        Content SID of the approved template (HX...)
// Countries allowed: set in the app's admin panel (nj_app_settings).
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase automatically.

import { Webhook } from "npm:standardwebhooks@1.0.0";
import { createClient } from "npm:@supabase/supabase-js@2.120.0";

const ACCOUNT = Deno.env.get("TWILIO_ACCOUNT_SID");
const FROM = Deno.env.get("NJ_WA_FROM") ?? "+13266002566";
const TEMPLATE = Deno.env.get("NJ_WA_TEMPLATE") ?? "HXbaade49afe5b40d89b6b839d8582b390";

const admin = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "", { auth: { persistSession: false } });

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const fail = (status: number, message: string) => json(status, { error: { http_code: status, message } });

Deno.serve(async (req) => {
  if (req.method !== "POST") return fail(405, "Method not allowed");

  const hookSecret = Deno.env.get("SEND_SMS_HOOK_SECRET");
  const keySid = Deno.env.get("TWILIO_API_KEY");
  const keySecret = Deno.env.get("TWILIO_API_SECRET");
  if (!hookSecret || !keySid || !keySecret || !ACCOUNT) return fail(500, "WhatsApp sign-in is not configured yet.");

  // 1. Only accept requests signed by Supabase Auth.
  const payload = await req.text();
  let event: { user?: { phone?: string; new_phone?: string; phone_change?: string }; sms?: { otp?: string; phone?: string } };
  try {
    const wh = new Webhook(hookSecret.replace(/^v1,whsec_/, ""));
    event = wh.verify(payload, Object.fromEntries(req.headers)) as typeof event;
  } catch {
    return fail(401, "Invalid signature");
  }

  // When a member links a number to their account (phone change), the code goes to the new number.
  const to = event.sms?.phone || event.user?.new_phone || event.user?.phone_change || event.user?.phone || "";
  const digits = String(to).replace(/\D/g, "");
  const otp = String(event.sms?.otp ?? "");
  if (digits.length < 8 || !/^\d{4,10}$/.test(otp)) return fail(400, "Missing phone number or code");

  // 2. Stop abuse: only the countries switched on in the admin panel, and a few codes per number
  //    (3 per 10 minutes, 8 per day, 300 per hour in total).
  const { data: countryOk, error: countryErr } = await admin.rpc("nj_wa_country_allowed", { p_phone: digits });
  if (countryErr) console.error("country_check_failed", countryErr.message);
  if (countryOk === false) return fail(400, "WhatsApp codes are not available for numbers in this country yet. Please use email.");
  const { data: allowed, error: limitErr } = await admin.rpc("nj_otp_allow", { p_phone: digits });
  if (limitErr) {
    console.error("limit_check_failed", limitErr.message);
    return fail(503, "Could not send the code right now. Try again in a moment, or use email.");
  }
  if (allowed !== true) return fail(429, "Too many codes for this number. Wait 10 minutes, or use email.");

  // 3. Send the approved WhatsApp authentication template with the code.
  const body = new URLSearchParams({
    From: `whatsapp:${FROM}`,
    To: `whatsapp:+${digits}`,
    ContentSid: TEMPLATE,
    ContentVariables: JSON.stringify({ "1": otp }),
  });
  let res: Response;
  try {
    res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${ACCOUNT}/Messages.json`, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Authorization: "Basic " + btoa(`${keySid}:${keySecret}`),
      },
      body,
    });
  } catch {
    return fail(502, "Could not reach WhatsApp. Try again in a moment.");
  }

  if (!res.ok) {
    const info = await res.json().catch(() => ({}));
    // Log Twilio's reason for the owner, never the code itself.
    console.error("twilio_error", res.status, info?.code, info?.message);
    return fail(502, "Could not send the WhatsApp code. Check the number has WhatsApp, or use email.");
  }
  return json(200, {});
});
