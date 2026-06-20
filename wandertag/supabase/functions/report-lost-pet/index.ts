import { corsHeaders, err, json, supabaseAdmin } from "../_shared/supabase.ts";

// Authenticated: owner marks their pet as LOST (or reverts to SAFE/FOUND).
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return err("Unauthorized", 401);

  const { pet_id, status } = await req.json();
  if (!pet_id || !status) return err("pet_id and status are required");

  const validStatuses = ["SAFE", "LOST", "FOUND", "DECEASED"];
  if (!validStatuses.includes(status)) {
    return err(`status must be one of: ${validStatuses.join(", ")}`);
  }

  const supabase = supabaseAdmin();

  const { data: { user }, error: userError } = await supabase.auth.getUser(
    authHeader.replace("Bearer ", "")
  );
  if (userError || !user) return err("Unauthorized", 401);

  const { data: pet, error: petError } = await supabase
    .from("pets")
    .select("pet_id, owner_id")
    .eq("pet_id", pet_id)
    .eq("owner_id", user.id)
    .single();

  if (petError || !pet) return err("Pet not found or not owned by you", 404);

  const { error: updateError } = await supabase
    .from("pets")
    .update({ pet_status: status })
    .eq("pet_id", pet_id);

  if (updateError) return err("Failed to update pet status", 500);

  return json({ success: true, pet_id, status });
});
