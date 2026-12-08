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

  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey) return Response.json({ error: "Server configuration is incomplete" }, { status: 500, headers: cors });

  const authorization = req.headers.get("Authorization") ?? "";
  const token = authorization.replace(/^Bearer\s+/i, "");
  if (!token) return Response.json({ error: "Sign in first" }, { status: 401, headers: cors });

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: { user }, error } = await admin.auth.getUser(token);
  if (error || !user) return Response.json({ error: "Invalid session" }, { status: 401, headers: cors });

  const allowedEmail = (Deno.env.get("BELLNBUY_ADMIN_EMAIL") ?? "teambnbworks@gmail.com").toLowerCase();
  if ((user.email ?? "").toLowerCase() !== allowedEmail) {
    return Response.json({ error: "This email is not authorised as the store administrator" }, { status: 403, headers: cors });
  }

  const { data, error: updateError } = await admin.auth.admin.updateUserById(user.id, {
    app_metadata: { ...(user.app_metadata ?? {}), role: "admin" },
  });
  if (updateError) return Response.json({ error: updateError.message }, { status: 400, headers: cors });

  return Response.json({ success: true, email: data.user.email }, { headers: cors });
});
