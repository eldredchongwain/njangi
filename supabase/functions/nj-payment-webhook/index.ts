// ⚠️ DO NOT DEPLOY OR SWITCH ON AS IT IS. This is an unfinished template: it collects contributions into NjangiKwat's own
// merchant account and nothing passes the money on to the group. It must be rebuilt on Flutterwave subaccounts, so each
// contribution settles straight into the group's own payout account (nj_group_payouts, migration 021), before any use.
// NjangiKwat payment webhook.
// A licensed payment aggregator (MTN MoMo / Orange Money collection) calls this URL when a
// contribution succeeds. It marks the matching payment as proven by the provider, so neither
// side has to confirm it by hand.
//
// Safe by default: until the NJ_WEBHOOK_SECRET secret is set in Supabase, every call is refused.
// Each aggregator signs and shapes its callbacks differently: adapt `parse()` and `verify()`
// to the provider you sign up with, using their documentation.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.120.0";

const SECRET = Deno.env.get("NJ_WEBHOOK_SECRET") ?? "";
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});

async function hmacHex(body: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

// Generic format: header x-nj-signature = hex HMAC-SHA256 of the raw body with NJ_WEBHOOK_SECRET.
async function verify(req: Request, body: string): Promise<boolean> {
  if (!SECRET) return false;
  const given = (req.headers.get("x-nj-signature") ?? "").toLowerCase();
  return safeEqual(given, await hmacHex(body));
}

// Generic body: { payment_id, reference, amount, status }. The app puts the NjangiKwat payment id
// in the provider's "external reference" field when it starts a collection.
function parse(json: Record<string, unknown>) {
  return {
    paymentId: String(json.payment_id ?? json.external_reference ?? ""),
    reference: String(json.reference ?? json.transaction_id ?? ""),
    amount: Number(json.amount ?? 0),
    ok: ["SUCCESSFUL", "SUCCESS", "COMPLETED"].includes(String(json.status ?? "").toUpperCase()),
  };
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const body = await req.text();
  if (!(await verify(req, body))) return new Response("Unauthorized", { status: 401 });
  let json: Record<string, unknown>;
  try { json = JSON.parse(body); } catch { return new Response("Bad JSON", { status: 400 }); }
  const p = parse(json);
  if (!p.ok) return Response.json({ ignored: true });
  if (!/^[0-9a-f-]{36}$/i.test(p.paymentId)) return new Response("Unknown payment", { status: 400 });
  const { error } = await admin.rpc("nj_provider_confirm", { p_payment: p.paymentId, p_reference: p.reference || null, p_amount: p.amount });
  if (error) return Response.json({ error: error.message }, { status: 422 });
  return Response.json({ confirmed: true });
});
