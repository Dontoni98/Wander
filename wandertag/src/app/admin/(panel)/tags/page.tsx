import { createClient } from "@/utils/supabase/server";
import AdminClient from "../../../dashboard/admin/AdminClient";

export default async function AdminTagsPage() {
  const supabase = await createClient();

  const { data: tags } = await supabase
    .from("nfc_tags")
    .select("tag_id, public_code, nfc_uid, fdxb_chip_number, status, created_at")
    .order("created_at", { ascending: false })
    .limit(100);

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-xl font-bold text-white">Tag provisioning</h1>
        <p className="text-slate-400 text-sm mt-1">Create tags and generate QR activation codes for packaging.</p>
      </div>
      {/* AdminClient is a 'use client' component — it renders fine inside a dark layout */}
      <AdminClient existingTags={tags ?? []} />
    </div>
  );
}
