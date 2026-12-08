import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return Response.json({ error: "Method not allowed" }, { status: 405, headers: cors });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const resendKey = Deno.env.get("RESEND_API_KEY");
  const fromEmail = Deno.env.get("RESEND_FROM_EMAIL") ?? "onboarding@resend.dev";
  if (!supabaseUrl || !serviceKey || !resendKey) {
    return Response.json({ error: "Order email is not configured yet. Add RESEND_API_KEY and RESEND_FROM_EMAIL in Supabase Edge Function secrets." }, { status: 503, headers: cors });
  }

  let body: { order_number?: string; phone?: string };
  try { body = await req.json(); } catch {
    return Response.json({ error: "Invalid request" }, { status: 400, headers: cors });
  }
  const orderNumber = (body.order_number ?? "").trim().toUpperCase();
  const phone = (body.phone ?? "").replace(/[^0-9]/g, "");
  if (!/^BNB-[A-F0-9]{10}$/.test(orderNumber) || phone.length < 10 || phone.length > 16) {
    return Response.json({ error: "Invalid order verification details" }, { status: 400, headers: cors });
  }

  const db = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: order, error: orderError } = await db
    .from("orders")
    .select("id,order_number,customer_name,customer_phone,customer_email,delivery_address,delivery_city,delivery_province,subtotal,delivery_fee,total_amount,created_at,notification_sent_at")
    .eq("order_number", orderNumber)
    .maybeSingle();

  if (orderError || !order || order.customer_phone.replace(/[^0-9]/g, "") !== phone) {
    return Response.json({ error: "Order could not be verified" }, { status: 404, headers: cors });
  }
  if (Date.now() - new Date(order.created_at).getTime() > 30 * 60 * 1000) {
    return Response.json({ error: "Order notification window has expired" }, { status: 410, headers: cors });
  }
  if (order.notification_sent_at) {
    return Response.json({ success: true, already_sent: true }, { headers: cors });
  }

  const { data: claimed, error: claimError } = await db
    .from("orders")
    .update({ notification_sent_at: new Date().toISOString() })
    .eq("id", order.id)
    .is("notification_sent_at", null)
    .select("id")
    .maybeSingle();
  if (claimError || !claimed) {
    return Response.json({ success: true, already_sent: true }, { headers: cors });
  }

  const { data: items } = await db
    .from("order_items")
    .select("product_name,quantity,size,color,unit_price,total_price")
    .eq("order_id", order.id);

  const lines = (items ?? []).map((item) =>
    `- ${item.product_name} | ${item.size} / ${item.color} | Qty ${item.quantity} | Rs. ${item.total_price}`
  ).join("\n");

  const message = [
    `New BELLnBUY COD order: ${order.order_number}`,
    `Customer: ${order.customer_name}`,
    `Phone: ${order.customer_phone}`,
    `Email: ${order.customer_email ?? "Not provided"}`,
    `Address: ${order.delivery_address}, ${order.delivery_city}, ${order.delivery_province}`,
    "",
    "Items:",
    lines,
    "",
    `Subtotal: Rs. ${order.subtotal}`,
    `Delivery: Rs. ${order.delivery_fee}`,
    `Total COD: Rs. ${order.total_amount}`,
  ].join("\n");

  const sent = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: fromEmail,
      to: ["teambnbworks@gmail.com"],
      subject: `BELLnBUY order ${order.order_number}`,
      text: message,
    }),
  });

  if (!sent.ok) {
    await db.from("orders").update({ notification_sent_at: null }).eq("id", order.id);
    const detail = await sent.text();
    return Response.json({ error: "Email provider rejected the notification", detail }, { status: 502, headers: cors });
  }

  return Response.json({ success: true }, { headers: cors });
});
