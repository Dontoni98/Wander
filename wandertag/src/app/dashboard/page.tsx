import { createClient } from "@/utils/supabase/server";
import Link from "next/link";
import { PawPrint, Tag, MessageSquare, Scan, ChevronRight } from "lucide-react";

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const [petsResult, tagsResult, messagesResult, scansResult] = await Promise.all([
    supabase.from("pets").select("pet_id", { count: "exact", head: true }).eq("owner_id", user!.id),
    supabase.from("tag_ownerships").select("tag_id", { count: "exact", head: true }).eq("user_id", user!.id).is("released_at", null),
    supabase
      .from("contact_messages")
      .select("message_id", { count: "exact", head: true })
      .in(
        "tag_id",
        (await supabase.from("tag_ownerships").select("tag_id").eq("user_id", user!.id).is("released_at", null)).data?.map((o) => o.tag_id) ?? []
      ),
    supabase
      .from("tag_scans")
      .select("scan_id", { count: "exact", head: true })
      .in(
        "tag_id",
        (await supabase.from("tag_ownerships").select("tag_id").eq("user_id", user!.id).is("released_at", null)).data?.map((o) => o.tag_id) ?? []
      ),
  ]);

  const stats = [
    { label: "Pets",     value: petsResult.count ?? 0,     icon: PawPrint,     href: "/dashboard/pets",     color: "bg-teal-50 text-teal-600"   },
    { label: "Tags",     value: tagsResult.count ?? 0,     icon: Tag,          href: "/dashboard/tags",     color: "bg-violet-50 text-violet-600" },
    { label: "Messages", value: messagesResult.count ?? 0, icon: MessageSquare, href: "/dashboard/messages", color: "bg-amber-50 text-amber-600"   },
    { label: "Scans",    value: scansResult.count ?? 0,    icon: Scan,         href: "/dashboard/scans",    color: "bg-blue-50 text-blue-600"    },
  ];

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-slate-900">Overview</h1>
        <p className="text-slate-500 text-sm mt-1">Welcome back. Here&apos;s what&apos;s happening with your pets.</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {stats.map(({ label, value, icon: Icon, href, color }) => (
          <Link
            key={label}
            href={href}
            className="bg-white rounded-2xl border border-slate-200 p-5 hover:shadow-sm transition-shadow group"
          >
            <div className="flex items-center justify-between mb-3">
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${color}`}>
                <Icon size={18} />
              </div>
              <ChevronRight size={16} className="text-slate-300 group-hover:text-slate-500 transition-colors" />
            </div>
            <p className="text-2xl font-bold text-slate-900">{value}</p>
            <p className="text-sm text-slate-500 mt-0.5">{label}</p>
          </Link>
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-6">
        <h2 className="font-semibold text-slate-900 mb-4">Quick actions</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Link href="/dashboard/pets" className="flex items-center gap-3 px-4 py-3 rounded-xl border border-slate-200 hover:border-teal-300 hover:bg-teal-50 transition-colors text-sm text-slate-700 hover:text-teal-700">
            <PawPrint size={16} className="text-slate-400" />
            Add a pet
          </Link>
          <Link href="/dashboard/tags" className="flex items-center gap-3 px-4 py-3 rounded-xl border border-slate-200 hover:border-teal-300 hover:bg-teal-50 transition-colors text-sm text-slate-700 hover:text-teal-700">
            <Tag size={16} className="text-slate-400" />
            Claim a tag
          </Link>
          <Link href="/dashboard/messages" className="flex items-center gap-3 px-4 py-3 rounded-xl border border-slate-200 hover:border-teal-300 hover:bg-teal-50 transition-colors text-sm text-slate-700 hover:text-teal-700">
            <MessageSquare size={16} className="text-slate-400" />
            View messages
          </Link>
          <Link href="/dashboard/scans" className="flex items-center gap-3 px-4 py-3 rounded-xl border border-slate-200 hover:border-teal-300 hover:bg-teal-50 transition-colors text-sm text-slate-700 hover:text-teal-700">
            <Scan size={16} className="text-slate-400" />
            View scan history
          </Link>
        </div>
      </div>
    </div>
  );
}
