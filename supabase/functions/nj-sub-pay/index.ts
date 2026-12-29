// NjangiKwat group plans: pay through Flutterwave's own checkout page (MTN MoMo / Orange Money in XAF, or card).
// OFF until the NJ_FLW_SECRET_KEY secret is set (NjangiKwat's own key, separate from Boutikwat's), and until the admin
// switches payments on in the app. A payment counts only after Flutterwave itself confirms it, with the right amount
// and currency; a webhook only triggers that check, its content is never trusted.
//   POST {action:"start", group_id, months, method:"momo"|"card", phone?}  -> {url}
//   POST {action:"check", payment_id}                                       -> {status}
//   POST with the verif-hash header (Flutterwave webhook, secret NJ_FLW_SECRET_HASH)
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.120.0";

const env = (k: string) => Deno.env.get(k) ?? "";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, verif-hash" };
const json = (b: unknown, status = 200) => Response.json(b, { status, headers: cors });
const SITE = () => env("NJ_SITE_URL") || "https://njangikwat.ayongnestudio.com";
const admin = () => createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
const isId = (s: unknown) => /^[0-9a-f-]{36}$/i.test(String(s ?? ""));

async function flw(path: string, body?: unknown, method = "POST") {
  const r = await fetch(`https://api.flutterwave.com/v3/${path}`, {
    method, headers: { Authorization: `Bearer ${env("NJ_FLW_SECRET_KEY")}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok || data?.status === "error") throw new Error(`flutterwave: ${data?.message || r.status}`);
  return data;
}

function sameText(a: string, b: string) {
  if (!a || a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

// Cameroon mobile number -> 2376XXXXXXXX, or null
function cmPhone(raw: string) {
  let d = String(raw || "").replace(/\D/g, "");
  if (d.startsWith("00237")) d = d.slice(5); else if (d.startsWith("237")) d = d.slice(3);
  return /^6\d{8}$/.test(d) ? "237" + d : null;
}

// Ask Flutterwave whether the money really arrived; only then extend the group's plan.
async function settle(id: string) {
  const db = admin();
  const { data: p } = await db.from("nj_sub_payments").select("id, amount, currency, status").eq("id", id).maybeSingle();
  if (!p) return "unknown";
  if (p.status !== "pending") return p.status;
  let tx: any;
  try { tx = (await flw(`transactions/verify_by_reference?tx_ref=${encodeURIComponent(id)}`, undefined, "GET"))?.data || {}; }
  catch (_e) { return "pending"; }
  const st = String(tx.status || "").toLowerCase();
  if (st === "successful" && tx.tx_ref === id) {
    const { data, error } = await db.rpc("nj_sub_settle", { p_id: id, p_ref: String(tx.id), p_amount: Number(tx.amount), p_currency: String(tx.currency) });
    return error ? "pending" : String(data);
  }
  if (st === "failed" || st === "cancelled") { await db.rpc("nj_sub_fail", { p_id: id, p_error: st }); return "failed"; }
  return "pending";
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  if (!env("NJ_FLW_SECRET_KEY")) return json({ error: "not_configured" }, 501);

  // Flutterwave webhook: the secret hash set in its dashboard comes in the verif-hash header.
  if (req.headers.get("verif-hash") !== null) {
    if (!env("NJ_FLW_SECRET_HASH") || !sameText(String(req.headers.get("verif-hash")), env("NJ_FLW_SECRET_HASH"))) return json({ error: "bad_signature" }, 401);
    const ev = await req.json().catch(() => ({}));
    const ref = ev?.data?.tx_ref ?? ev?.txRef;
    if (isId(ref)) await settle(String(ref));
    return json({ received: true });
  }

  const b = await req.json().catch(() => ({}));
  const auth = req.headers.get("Authorization") ?? "";
  const user = createClient(env("SUPABASE_URL"), env("SUPABASE_ANON_KEY"), { global: { headers: { Authorization: auth } } });

  if (b.action === "check") {
    if (!isId(b.payment_id)) return json({ error: "bad_request" }, 400);
    // the person who started it (or the admin) can ask; row-level rules in nj_sub_payment decide
    const { data: mine } = await user.rpc("nj_sub_payment", { p_id: b.payment_id });
    if (!mine) return json({ error: "not_found" }, 404);
    return json({ status: await settle(b.payment_id), group_id: mine.group_id });
  }

  if (b.action === "start") {
    if (!isId(b.group_id)) return json({ error: "bad_request" }, 400);
    const method = b.method === "card" ? "card" : "momo";
    const phone = method === "momo" ? cmPhone(b.phone) : null;
    if (method === "momo" && !phone) return json({ error: "bad_phone" }, 400);
    const { data: c, error } = await user.rpc("nj_sub_checkout", { g: b.group_id, p_months: Number(b.months), p_method: method });
    if (error || !c) return json({ error: error?.message || "refused" }, 400);
    try {
      const r = await flw("payments", {
        tx_ref: c.id, amount: c.amount, currency: c.currency,
        payment_options: method === "card" ? "card" : "mobilemoneyfranco",
        redirect_url: `${SITE()}/?plan=${c.id}`,
        customer: { email: c.email || "njangikwat@ayongnestudio.com", name: String(c.group).slice(0, 60), phonenumber: phone || undefined },
        customizations: { title: "NjangiKwat", description: `NjangiKwat · ${c.group} · ${c.months} ${c.months === 1 ? "month" : "months"}`.slice(0, 120), logo: `${SITE()}/icon-512.png` },
        meta: { payment_id: c.id, group_id: b.group_id, months: c.months },
      });
      const link = r?.data?.link;
      if (!link) throw new Error("flutterwave: no link");
      return json({ payment_id: c.id, url: link });
    } catch (e) {
      await admin().rpc("nj_sub_fail", { p_id: c.id, p_error: String((e as Error).message) });
      return json({ error: "provider_error" }, 502);
    }
  }
  return json({ error: "bad_request" }, 400);
});
