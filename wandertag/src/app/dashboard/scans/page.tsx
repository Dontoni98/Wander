import { createClient } from "@/utils/supabase/server";
import { Scan, MapPin } from "lucide-react";

type TagScan = {
  scan_id: string;
  tag_id: string;
  scanned_at: string;
  latitude: number | null;
  longitude: number | null;
  accuracy_meters: number | null;
  user_agent: string | null;
  nfc_tags: { public_code: string } | null;
};

export default async function ScansPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const { data: ownerships } = await supabase
    .from("tag_ownerships")
    .select("tag_id")
    .eq("user_id", user!.id)
    .is("released_at", null);

  const tagIds = ownerships?.map((o) => o.tag_id) ?? [];

  const { data: scans } = tagIds.length
    ? await supabase
        .from("tag_scans")
        .select("*, nfc_tags(public_code)")
        .in("tag_id", tagIds)
        .order("scanned_at", { ascending: false })
        .limit(100)
    : { data: [] as TagScan[] };

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-slate-900">Scan history</h1>
        <p className="text-slate-500 text-sm mt-1">Every time your tag was scanned.</p>
      </div>

      {!scans?.length ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-200 p-12 text-center">
          <Scan size={32} className="text-slate-300 mx-auto mb-3" />
          <p className="text-slate-500 text-sm">No scans yet. Share your tag to see activity here.</p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="text-left px-5 py-3 text-xs font-medium text-slate-500 uppercase tracking-wider">Tag</th>
                <th className="text-left px-5 py-3 text-xs font-medium text-slate-500 uppercase tracking-wider">Time</th>
                <th className="text-left px-5 py-3 text-xs font-medium text-slate-500 uppercase tracking-wider">Location</th>
                <th className="text-left px-5 py-3 text-xs font-medium text-slate-500 uppercase tracking-wider">Device</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(scans as TagScan[]).map((scan) => (
                <tr key={scan.scan_id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-5 py-3 font-mono text-xs text-teal-600">
                    {scan.nfc_tags?.public_code ?? "—"}
                  </td>
                  <td className="px-5 py-3 text-slate-700">
                    {new Date(scan.scanned_at).toLocaleDateString("en-US", {
                      month: "short", day: "numeric", year: "numeric",
                      hour: "2-digit", minute: "2-digit",
                    })}
                  </td>
                  <td className="px-5 py-3 text-slate-500">
                    {scan.latitude && scan.longitude ? (
                      <a
                        href={`https://maps.google.com/?q=${scan.latitude},${scan.longitude}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1 text-teal-600 hover:underline"
                      >
                        <MapPin size={12} />
                        {scan.latitude.toFixed(4)}, {scan.longitude.toFixed(4)}
                      </a>
                    ) : (
                      <span className="text-slate-300">No location</span>
                    )}
                  </td>
                  <td className="px-5 py-3 text-slate-400 text-xs max-w-xs truncate">
                    {scan.user_agent?.split(" ")[0] ?? "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
