import { corsHeaders, err, json, supabaseAdmin } from "../_shared/supabase.ts";

// Called every time an NFC tag is scanned.
// Records the scan event and returns the public pet profile.
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const { public_code, latitude, longitude, accuracy_meters } = await req.json();

  if (!public_code) return err("public_code is required");

  const supabase = supabaseAdmin();

  // Resolve: public_code → tag → active assignment → pet → active owner
  const { data: tag, error: tagError } = await supabase
    .from("nfc_tags")
    .select("tag_id, status")
    .eq("public_code", public_code)
    .single();

  if (tagError || !tag) return err("Tag not found", 404);
  if (tag.status === "DISABLED") return err("This tag has been disabled", 403);

  // Log the scan
  await supabase.from("tag_scans").insert({
    tag_id: tag.tag_id,
    latitude: latitude ?? null,
    longitude: longitude ?? null,
    accuracy_meters: accuracy_meters ?? null,
    user_agent: req.headers.get("user-agent"),
    ip_address: req.headers.get("x-forwarded-for")?.split(",")[0] ?? null,
    referrer: req.headers.get("referer"),
  });

  // Get active assignment → pet
  const { data: assignment } = await supabase
    .from("tag_assignments")
    .select("pet_id")
    .eq("tag_id", tag.tag_id)
    .is("unassigned_at", null)
    .single();

  if (!assignment) {
    return json({ tag_status: tag.status, pet: null });
  }

  const { data: pet } = await supabase
    .from("pets")
    .select("pet_id, name, species, breed, color, birth_date, public_notes, image_url, pet_status, owner_id")
    .eq("pet_id", assignment.pet_id)
    .single();

  if (!pet) return json({ tag_status: tag.status, pet: null });

  // Get owner's phone (exposed for contact — never expose email or private data)
  const { data: owner } = await supabase
    .from("profiles")
    .select("display_name, phone")
    .eq("id", pet.owner_id)
    .single();

  return json({
    tag_status: tag.status,
    pet: {
      pet_id: pet.pet_id,
      name: pet.name,
      species: pet.species,
      breed: pet.breed,
      color: pet.color,
      birth_date: pet.birth_date,
      public_notes: pet.public_notes,
      image_url: pet.image_url,
      pet_status: pet.pet_status,
    },
    owner: {
      display_name: owner?.display_name ?? null,
      phone: owner?.phone ?? null,
    },
  });
});
