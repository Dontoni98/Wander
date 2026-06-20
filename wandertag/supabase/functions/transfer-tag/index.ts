import { corsHeaders, err, json, supabaseAdmin } from "../_shared/supabase.ts";

// Authenticated: current owner releases a tag so a new owner can claim it.
// Does NOT transfer directly to another user — new owner must use claim-tag.
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return err("Unauthorized", 401);

  const { tag_id } = await req.json();
  if (!tag_id) return err("tag_id is required");

  const supabase = supabaseAdmin();

  const { data: { user }, error: userError } = await supabase.auth.getUser(
    authHeader.replace("Bearer ", "")
  );
  if (userError || !user) return err("Unauthorized", 401);

  const { data: ownership } = await supabase
    .from("tag_ownerships")
    .select("ownership_id")
    .eq("tag_id", tag_id)
    .eq("user_id", user.id)
    .is("released_at", null)
    .single();

  if (!ownership) return err("Tag not found or not owned by you", 404);

  const { data: tag } = await supabase
    .from("nfc_tags")
    .select("status")
    .eq("tag_id", tag_id)
    .single();

  if (tag?.status === "STOLEN") {
    return err("Cannot release a stolen tag — contact support", 403);
  }

  const now = new Date().toISOString();

  // Release ownership
  await supabase
    .from("tag_ownerships")
    .update({ released_at: now })
    .eq("ownership_id", ownership.ownership_id);

  // Unassign any pet
  await supabase
    .from("tag_assignments")
    .update({ unassigned_at: now })
    .eq("tag_id", tag_id)
    .is("unassigned_at", null);

  return json({ success: true, tag_id, message: "Tag released. A new owner can now claim it." });
});
