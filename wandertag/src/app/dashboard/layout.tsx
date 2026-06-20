import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/utils/supabase/server";
import { Tag, PawPrint, MessageSquare, Scan, LayoutDashboard } from "lucide-react";
import SignOutButton from "./SignOutButton";

const NAV = [
  { href: "/dashboard",          label: "Overview",  icon: LayoutDashboard },
  { href: "/dashboard/pets",     label: "Pets",      icon: PawPrint        },
  { href: "/dashboard/tags",     label: "Tags",      icon: Tag             },
  { href: "/dashboard/messages", label: "Messages",  icon: MessageSquare   },
  { href: "/dashboard/scans",    label: "Scans",     icon: Scan            },
];

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) redirect("/auth/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, email")
    .eq("id", user.id)
    .single();

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <aside className="w-60 shrink-0 bg-white border-r border-slate-200 flex flex-col">
        <div className="px-5 py-5 border-b border-slate-100">
          <Link href="/" className="flex items-center gap-2 font-semibold text-slate-900">
            <Tag size={20} className="text-teal-600" />
            WanderTag
          </Link>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-0.5">
          {NAV.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors group"
            >
              <Icon size={17} className="text-slate-400 group-hover:text-teal-600 transition-colors" />
              {label}
            </Link>
          ))}
        </nav>

        <div className="px-4 py-4 border-t border-slate-100">
          <div className="flex items-center gap-2 mb-3 px-1">
            <div className="w-7 h-7 rounded-full bg-teal-100 flex items-center justify-center text-teal-700 text-xs font-semibold shrink-0">
              {(profile?.display_name ?? profile?.email ?? "?")[0].toUpperCase()}
            </div>
            <span className="text-xs text-slate-600 truncate">{profile?.display_name ?? profile?.email}</span>
          </div>
          <SignOutButton />
        </div>
      </aside>

      <main className="flex-1 overflow-auto">
        {children}
      </main>
    </div>
  );
}
