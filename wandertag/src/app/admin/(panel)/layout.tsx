import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/utils/supabase/server";
import { ShieldCheck, QrCode, Tag, LogOut } from "lucide-react";
import AdminSignOutButton from "./AdminSignOutButton";

const NAV = [
  { href: "/admin",       label: "Overview",    icon: ShieldCheck },
  { href: "/admin/tags",  label: "Provisioning", icon: QrCode     },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) redirect("/admin/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, email, is_admin")
    .eq("id", user.id)
    .single();

  if (!profile?.is_admin) redirect("/admin/login");

  return (
    <div className="min-h-screen bg-slate-950 flex">
      {/* Sidebar */}
      <aside className="w-56 shrink-0 bg-slate-900 border-r border-slate-800 flex flex-col">
        <div className="px-5 py-5 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 bg-teal-500/20 rounded-lg flex items-center justify-center">
              <ShieldCheck size={15} className="text-teal-400" />
            </div>
            <div>
              <p className="text-xs font-semibold text-white leading-none">WanderTag</p>
              <p className="text-xs text-slate-500 leading-none mt-0.5">Admin</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 px-2 py-4 space-y-0.5">
          {NAV.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-slate-400 hover:bg-slate-800 hover:text-white transition-colors group"
            >
              <Icon size={16} className="group-hover:text-teal-400 transition-colors" />
              {label}
            </Link>
          ))}
        </nav>

        <div className="px-3 py-4 border-t border-slate-800">
          <div className="flex items-center gap-2 px-2 mb-2">
            <div className="w-6 h-6 rounded-full bg-slate-700 flex items-center justify-center text-slate-300 text-xs font-semibold shrink-0">
              {(profile.display_name ?? profile.email ?? "A")[0].toUpperCase()}
            </div>
            <span className="text-xs text-slate-400 truncate">{profile.display_name ?? profile.email}</span>
          </div>
          <AdminSignOutButton />
        </div>
      </aside>

      {/* Content */}
      <main className="flex-1 overflow-auto bg-slate-950">
        {children}
      </main>
    </div>
  );
}
