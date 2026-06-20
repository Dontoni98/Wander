"use client";

import { useState } from "react";
import { Tag, Plus, X, AlertTriangle, ShieldAlert } from "lucide-react";
import { createClient } from "@/utils/supabase/client";

type NfcTag = { tag_id: string; public_code: string; nfc_uid: string; status: string };
type Assignment = { tag_id: string; pet_id: string };
type Pet = { pet_id: string; name: string };

const TAG_STATUS_STYLES: Record<string, { label: string; bg: string; text: string }> = {
  ACTIVE:   { label: "Active",   bg: "bg-emerald-100", text: "text-emerald-700" },
  LOST:     { label: "Lost",     bg: "bg-amber-100",   text: "text-amber-700"   },
  STOLEN:   { label: "Stolen",   bg: "bg-red-100",     text: "text-red-700"     },
  DISABLED: { label: "Disabled", bg: "bg-slate-100",   text: "text-slate-500"   },
};

export default function TagsClient({
  initialTags, initialAssignments, pets,
}: {
  initialTags: NfcTag[];
  initialAssignments: Assignment[];
  pets: Pet[];
}) {
  const [tags, setTags] = useState(initialTags);
  const [assignments, setAssignments] = useState(initialAssignments);
  const [showClaim, setShowClaim] = useState(false);
  const [claimCode, setClaimCode] = useState("");
  const [claimPublicCode, setClaimPublicCode] = useState("");
  const [claimError, setClaimError] = useState("");
  const [claimLoading, setClaimLoading] = useState(false);

  const getSession = async () => {
    const supabase = createClient();
    const { data: { session } } = await supabase.auth.getSession();
    return session;
  };

  const handleClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    setClaimLoading(true);
    setClaimError("");
    const session = await getSession();

    const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/claim-tag`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
        Authorization: `Bearer ${session!.access_token}`,
      },
      body: JSON.stringify({ activation_code: claimCode, tag_public_code: claimPublicCode }),
    });

    const data = await res.json();
    if (!res.ok) {
      setClaimError(data.error ?? "Failed to claim tag");
    } else {
      setShowClaim(false);
      setClaimCode("");
      setClaimPublicCode("");
      window.location.reload();
    }
    setClaimLoading(false);
  };

  const reportStatus = async (tagId: string, endpoint: string) => {
    const session = await getSession();
    await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/${endpoint}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
        Authorization: `Bearer ${session!.access_token}`,
      },
      body: JSON.stringify({ tag_id: tagId, status: endpoint === "report-lost-tag" ? "LOST" : undefined }),
    });
    const newStatus = endpoint === "report-lost-tag" ? "LOST" : "STOLEN";
    setTags(tags.map((t) => t.tag_id === tagId ? { ...t, status: newStatus } : t));
  };

  const assignPet = async (tagId: string, petId: string) => {
    const supabase = createClient();
    await supabase.from("tag_assignments")
      .update({ unassigned_at: new Date().toISOString() })
      .eq("tag_id", tagId).is("unassigned_at", null);

    if (petId) {
      await supabase.from("tag_assignments").insert({ tag_id: tagId, pet_id: petId });
      setAssignments([...assignments.filter((a) => a.tag_id !== tagId), { tag_id: tagId, pet_id: petId }]);
    } else {
      setAssignments(assignments.filter((a) => a.tag_id !== tagId));
    }
  };

  return (
    <div className="space-y-4">
      <button onClick={() => setShowClaim(true)}
        className="flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white px-4 py-2.5 rounded-xl text-sm font-medium transition-colors">
        <Plus size={16} /> Claim tag
      </button>

      {/* Claim modal */}
      {showClaim && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-semibold text-slate-900">Claim a tag</h3>
              <button onClick={() => setShowClaim(false)} className="text-slate-400 hover:text-slate-600"><X size={20} /></button>
            </div>
            <p className="text-sm text-slate-500 mb-4">Enter the public code printed on your tag and the activation code from the packaging.</p>
            <form onSubmit={handleClaim} className="space-y-3">
              <input required placeholder="Tag public code (e.g. WT-A1B2C3)" value={claimPublicCode}
                onChange={(e) => setClaimPublicCode(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent font-mono" />
              <input required placeholder="Activation code" value={claimCode}
                onChange={(e) => setClaimCode(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent font-mono" />
              {claimError && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{claimError}</p>}
              <div className="flex gap-2 pt-1">
                <button type="button" onClick={() => setShowClaim(false)}
                  className="flex-1 border border-slate-200 text-slate-600 py-2.5 rounded-lg text-sm hover:bg-slate-50 transition-colors">Cancel</button>
                <button type="submit" disabled={claimLoading}
                  className="flex-1 bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white py-2.5 rounded-lg text-sm font-medium transition-colors">
                  {claimLoading ? "Claiming…" : "Claim tag"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {tags.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-200 p-12 text-center">
          <Tag size={32} className="text-slate-300 mx-auto mb-3" />
          <p className="text-slate-500 text-sm">No tags yet. Claim your first WanderTag to get started.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {tags.map((tag) => {
            const s = TAG_STATUS_STYLES[tag.status] ?? TAG_STATUS_STYLES.ACTIVE;
            const assignment = assignments.find((a) => a.tag_id === tag.tag_id);
            const assignedPet = pets.find((p) => p.pet_id === assignment?.pet_id);

            return (
              <div key={tag.tag_id} className="bg-white rounded-2xl border border-slate-200 p-5">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <p className="font-mono text-sm font-semibold text-slate-900">{tag.public_code}</p>
                    <p className="text-xs text-slate-400 mt-0.5">NFC: {tag.nfc_uid}</p>
                  </div>
                  <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${s.bg} ${s.text}`}>{s.label}</span>
                </div>

                {/* Pet assignment */}
                <div className="mb-3">
                  <label className="text-xs text-slate-500 block mb-1">Assigned pet</label>
                  <select
                    value={assignment?.pet_id ?? ""}
                    onChange={(e) => assignPet(tag.tag_id, e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                  >
                    <option value="">— Not assigned —</option>
                    {pets.map((p) => (
                      <option key={p.pet_id} value={p.pet_id}>{p.name}</option>
                    ))}
                  </select>
                </div>

                <div className="flex gap-2 pt-2 border-t border-slate-100">
                  {tag.status !== "LOST" && tag.status !== "STOLEN" && (
                    <button onClick={() => reportStatus(tag.tag_id, "report-lost-tag")}
                      className="flex items-center gap-1.5 text-xs text-amber-600 hover:bg-amber-50 px-2.5 py-1.5 rounded-lg transition-colors">
                      <AlertTriangle size={12} /> Report lost
                    </button>
                  )}
                  {tag.status !== "STOLEN" && (
                    <button onClick={() => reportStatus(tag.tag_id, "report-stolen-tag")}
                      className="flex items-center gap-1.5 text-xs text-red-600 hover:bg-red-50 px-2.5 py-1.5 rounded-lg transition-colors">
                      <ShieldAlert size={12} /> Report stolen
                    </button>
                  )}
                  <a href={`/t/${tag.public_code}`} target="_blank" rel="noopener noreferrer"
                    className="flex items-center gap-1.5 text-xs text-teal-600 hover:bg-teal-50 px-2.5 py-1.5 rounded-lg transition-colors ml-auto">
                    Preview →
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
