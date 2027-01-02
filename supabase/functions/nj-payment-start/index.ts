// ⚠️ DO NOT DEPLOY OR SWITCH ON AS IT IS. This is an unfinished template: it collects contributions into NjangiKwat's own
// merchant account and nothing passes the money on to the group. It must be rebuilt on Flutterwave subaccounts, so each
// contribution settles straight into the group's own payout account (nj_group_payouts, migration 021), before any use.
// NjangiKwat: start a mobile money collection (MTN MoMo / Orange Money) through a licensed aggregator.
// OFF until PAYMENT_API_URL and PAYMENT_API_KEY are set as secrets. The provider later calls
// nj-payment-webhook, which marks the payment as settled.
// Each aggregator has its own API: adapt `startCollection()` to the provider you sign up with.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.120.0";

const env = (k: string) => Deno.env.get(k) ?? "";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };

async function startCollection(p: { reference: string; amount: number; currency: string; phone: string; description: string }) {
  // Generic example; replace the body and headers with your aggregator's documented format.
  const r = await fetch(env("PAYMENT_API_URL"), {
    method: "POST",
    headers: { authorization: `Bearer ${env("PAYMENT_API_KEY")}`, "content-type": "application/json" },
    body: JSON.stringify({ external_reference: p.reference, amount: p.amount, currency: p.currency, phone: p.phone, description: p.description, callback_url: `${env("SUPABASE_URL")}/functions/v1/nj-payment-webhook` }),
  });
  if (!r.ok) throw new Error(`provider ${r.status}`);
  return await r.json();
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (!env("PAYMENT_API_URL") || !env("PAYMENT_API_KEY")) return Response.json({ error: "payments_off" }, { status: 503, headers: cors });
  const { payment_id, phone } = await req.json().catch(() => ({}));
  if (!payment_id || !phone) return Response.json({ error: "bad_request" }, { status: 400, headers: cors });
  // Read the payment as the signed-in user: row-level security proves they belong to the group.
  const user = createClient(env("SUPABASE_URL"), env("SUPABASE_ANON_KEY"), { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
  const { data: p, error } = await user.from("nj_payments").select("id, amount, fine, status, member_id, group_id, nj_groups(name, currency)").eq("id", payment_id).single();
  if (error || !p || p.status !== "pending") return Response.json({ error: "not_pending" }, { status: 400, headers: cors });
  const g: any = (p as any).nj_groups;
  try {
    await startCollection({ reference: p.id, amount: p.amount + p.fine, currency: g?.currency ?? "XAF", phone: String(phone).replace(/\D/g, ""), description: `NjangiKwat ${g?.name ?? ""}` });
    return Response.json({ started: true }, { headers: cors });
  } catch (e) {
    return Response.json({ error: String(e) }, { status: 502, headers: cors });
  }
});
