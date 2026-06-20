import { createClient } from "@/utils/supabase/server";
import PetsClient from "./PetsClient";

export default async function PetsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const { data: pets } = await supabase
    .from("pets")
    .select("*")
    .eq("owner_id", user!.id)
    .order("created_at", { ascending: false });

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Pets</h1>
          <p className="text-slate-500 text-sm mt-1">Manage your pet profiles.</p>
        </div>
      </div>
      <PetsClient initialPets={pets ?? []} />
    </div>
  );
}
