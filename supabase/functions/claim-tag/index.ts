import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS });
  }

  if (req.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }

  // Authenticate the calling user
  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return json({ error: "Unauthorized" }, 401);

  const userClient = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: authHeader } } }
  );

  const { data: { user } } = await userClient.auth.getUser();
  if (!user) return json({ error: "Unauthorized" }, 401);

  // Parse body
  let body: { activation_code?: string; tag_public_code?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid JSON body" }, 400);
  }

  const { activation_code, tag_public_code } = body;
  if (!activation_code || !tag_public_code) {
    return json({ error: "activation_code and tag_public_code are required" }, 400);
  }

  // Hash the submitted code (SHA-256, hex) — same algorithm as generate_tags.py
  const hashBuffer = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(activation_code.trim())
  );
  const codeHash = Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

  // All DB writes use the service role so RLS doesn't block us
  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  // 1. Resolve the tag
  const { data: tag, error: tagErr } = await admin
    .from("nfc_tags")
    .select("tag_id, status")
    .eq("public_code", tag_public_code.trim().toUpperCase())
    .single();

  if (tagErr || !tag) return json({ error: "Tag not found" }, 404);
  if (tag.status === "DISABLED" || tag.status === "STOLEN") {
    return json({ error: "This tag cannot be claimed" }, 403);
  }

  // 2. Check the tag isn't already owned
  const { data: existingOwner } = await admin
    .from("tag_ownerships")
    .select("ownership_id")
    .eq("tag_id", tag.tag_id)
    .is("released_at", null)
    .maybeSingle();

  if (existingOwner) return json({ error: "Tag is already claimed" }, 409);

  // 3. Validate activation code
  const { data: activation } = await admin
    .from("activation_codes")
    .select("activation_id, is_active, expires_at")
    .eq("tag_id", tag.tag_id)
    .eq("code_hash", codeHash)
    .maybeSingle();

  if (!activation) return json({ error: "Invalid activation code" }, 400);
  if (!activation.is_active) return json({ error: "Activation code already used" }, 400);
  if (activation.expires_at && new Date(activation.expires_at) < new Date()) {
    return json({ error: "Activation code has expired" }, 400);
  }

  // 4. Create ownership record
  const { error: ownerErr } = await admin
    .from("tag_ownerships")
    .insert({ tag_id: tag.tag_id, user_id: user.id });

  if (ownerErr) return json({ error: "Failed to claim tag" }, 500);

  // 5. Mark activation code as used
  await admin
    .from("activation_codes")
    .update({ is_active: false, claimed_at: new Date().toISOString() })
    .eq("activation_id", activation.activation_id);

  return json({ success: true, tag_id: tag.tag_id }, 200);
});

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });
}
