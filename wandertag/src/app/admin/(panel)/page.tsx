import { createClient } from "@/utils/supabase/server";
import Link from "next/link";
import { QrCode, Tag, ChevronRight } from "lucide-react";

export default async function AdminOverviewPage() {
  const supabase = await createClient();

  const [tagsResult, codesResult] = await Promise.all([
    supabase.from("nfc_tags").select("tag_id", { count: "exact", head: true }),
    supabase.from("activation_codes").select("activation_id", { count: "exact", head: true }).is("claimed_at", null).eq("is_active", true),
  ]);

  const stats = [
    { label: "Total tags",        value: tagsResult.count ?? 0,  href: "/admin/tags" },
    { label: "Unclaimed codes",   value: codesResult.count ?? 0, href: "/admin/tags" },
  ];

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-xl font-bold text-white">Overview</h1>
        <p className="text-slate-400 text-sm mt-1">WanderTag operations dashboard.</p>
      </div>

      <div className="grid grid-cols-2 gap-4 mb-8 max-w-md">
        {stats.map(({ label, value, href }) => (
          <Link key={label} href={href}
            className="bg-slate-800 border border-slate-700 rounded-2xl p-5 hover:border-teal-700 transition-colors group">
            <p className="text-2xl font-bold text-white mb-1">{value}</p>
            <p className="text-xs text-slate-400">{label}</p>
          </Link>
        ))}
      </div>

      <div className="bg-slate-800 border border-slate-700 rounded-2xl p-5 max-w-md">
        <h2 className="text-sm font-semibold text-white mb-3">Quick actions</h2>
        <Link href="/admin/tags"
          className="flex items-center justify-between px-4 py-3 rounded-xl border border-slate-700 hover:border-teal-700 hover:bg-slate-700/50 transition-colors text-sm text-slate-300 hover:text-white group">
          <div className="flex items-center gap-3">
            <QrCode size={16} className="text-slate-500 group-hover:text-teal-400" />
            Provision new tag + generate QR
          </div>
          <ChevronRight size={14} className="text-slate-600" />
        </Link>
      </div>
    </div>
  );
}
