import { corsHeaders, err, json, supabaseAdmin } from "../_shared/supabase.ts";

// Authenticated: owner marks their tag as LOST or reverts to ACTIVE.
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return err("Unauthorized", 401);

  const { tag_id, status } = await req.json();
  if (!tag_id || !status) return err("tag_id and status are required");

  const validStatuses = ["ACTIVE", "LOST"];
  if (!validStatuses.includes(status)) {
    return err(`status must be one of: ${validStatuses.join(", ")}`);
  }

  const supabase = supabaseAdmin();

  const { data: { user }, error: userError } = await supabase.auth.getUser(
    authHeader.replace("Bearer ", "")
  );
  if (userError || !user) return err("Unauthorized", 401);

  // Verify caller owns this tag
  const { data: ownership } = await supabase
    .from("tag_ownerships")
    .select("ownership_id")
    .eq("tag_id", tag_id)
    .eq("user_id", user.id)
    .is("released_at", null)
    .single();

  if (!ownership) return err("Tag not found or not owned by you", 404);

  const { error: updateError } = await supabase
    .from("nfc_tags")
    .update({ status })
    .eq("tag_id", tag_id);

  if (updateError) return err("Failed to update tag status", 500);

  return json({ success: true, tag_id, status });
});
