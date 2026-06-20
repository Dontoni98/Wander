import { createClient } from "@/utils/supabase/server";
import TagsClient from "./TagsClient";

export default async function TagsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const { data: ownerships } = await supabase
    .from("tag_ownerships")
    .select("tag_id, claimed_at")
    .eq("user_id", user!.id)
    .is("released_at", null);

  const tagIds = ownerships?.map((o) => o.tag_id) ?? [];

  const [tagsResult, assignmentsResult, petsResult] = await Promise.all([
    tagIds.length
      ? supabase.from("nfc_tags").select("*").in("tag_id", tagIds)
      : Promise.resolve({ data: [] }),
    tagIds.length
      ? supabase.from("tag_assignments").select("tag_id, pet_id").in("tag_id", tagIds).is("unassigned_at", null)
      : Promise.resolve({ data: [] }),
    supabase.from("pets").select("pet_id, name").eq("owner_id", user!.id),
  ]);

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-slate-900">Tags</h1>
        <p className="text-slate-500 text-sm mt-1">Claim and manage your WanderTags.</p>
      </div>
      <TagsClient
        initialTags={tagsResult.data ?? []}
        initialAssignments={assignmentsResult.data ?? []}
        pets={petsResult.data ?? []}
      />
    </div>
  );
}
