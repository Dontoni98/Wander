import { corsHeaders, err, json, supabaseAdmin } from "../_shared/supabase.ts";

// Authenticated: owner marks their tag as STOLEN.
// Stolen tags: scans are flagged, ownership transfer is blocked.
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

  const { error: updateError } = await supabase
    .from("nfc_tags")
    .update({ status: "STOLEN" })
    .eq("tag_id", tag_id);

  if (updateError) return err("Failed to update tag status", 500);

  return json({ success: true, tag_id, status: "STOLEN" });
});
