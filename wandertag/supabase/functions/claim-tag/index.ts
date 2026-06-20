import { corsHeaders, err, json, supabaseAdmin } from "../_shared/supabase.ts";

// Validates an activation code and creates ownership for the authenticated user.
// The raw code is sent by the client; this function hashes it and compares.
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return err("Unauthorized", 401);

  const { activation_code, tag_public_code } = await req.json();
  if (!activation_code || !tag_public_code) {
    return err("activation_code and tag_public_code are required");
  }

  const supabase = supabaseAdmin();

  // Identify caller
  const { data: { user }, error: userError } = await supabase.auth.getUser(
    authHeader.replace("Bearer ", "")
  );
  if (userError || !user) return err("Unauthorized", 401);

  // Resolve tag
  const { data: tag, error: tagError } = await supabase
    .from("nfc_tags")
    .select("tag_id, status")
    .eq("public_code", tag_public_code)
    .single();

  if (tagError || !tag) return err("Tag not found", 404);
  if (tag.status === "STOLEN") return err("This tag has been reported stolen", 403);
  if (tag.status === "DISABLED") return err("This tag has been disabled", 403);

  // Check tag doesn't already have an active owner
  const { data: existingOwner } = await supabase
    .from("tag_ownerships")
    .select("ownership_id")
    .eq("tag_id", tag.tag_id)
    .is("released_at", null)
    .single();

  if (existingOwner) return err("This tag is already claimed", 409);

  // Normalize and hash — strip dashes (cosmetic only) and uppercase before comparing
  const normalized = activation_code.replace(/-/g, "").toUpperCase();
  const codeHash = await sha256(normalized);

  const { data: activationRecord, error: codeError } = await supabase
    .from("activation_codes")
    .select("activation_id, expires_at, claimed_at, is_active")
    .eq("tag_id", tag.tag_id)
    .eq("code_hash", codeHash)
    .single();

  if (codeError || !activationRecord) return err("Invalid activation code", 400);
  if (!activationRecord.is_active || activationRecord.claimed_at) {
    return err("Activation code has already been used", 400);
  }
  if (activationRecord.expires_at && new Date(activationRecord.expires_at) < new Date()) {
    return err("Activation code has expired", 400);
  }

  // Create ownership and mark code as claimed — in a transaction via RPC would be ideal,
  // but we do it sequentially with service role (atomic enough for this use case)
  const { error: ownershipError } = await supabase
    .from("tag_ownerships")
    .insert({ tag_id: tag.tag_id, user_id: user.id });

  if (ownershipError) return err("Failed to claim tag", 500);

  await supabase
    .from("activation_codes")
    .update({ claimed_at: new Date().toISOString(), is_active: false })
    .eq("activation_id", activationRecord.activation_id);

  // Set tag status to ACTIVE if it wasn't
  await supabase
    .from("nfc_tags")
    .update({ status: "ACTIVE" })
    .eq("tag_id", tag.tag_id);

  return json({ success: true, tag_id: tag.tag_id });
});

async function sha256(text: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(text);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
