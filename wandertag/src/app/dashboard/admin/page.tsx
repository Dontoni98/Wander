import { createClient } from "@/utils/supabase/server";
import AdminClient from "./AdminClient";

export default async function AdminPage() {
  const supabase = await createClient();

  const { data: tags } = await supabase
    .from("nfc_tags")
    .select("tag_id, public_code, nfc_uid, fdxb_chip_number, status, created_at")
    .order("created_at", { ascending: false })
    .limit(50);

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-slate-900">Tag provisioning</h1>
        <p className="text-slate-500 text-sm mt-1">
          Create tags and generate QR activation codes for packaging.
        </p>
      </div>
      <AdminClient existingTags={tags ?? []} />
    </div>
  );
}
