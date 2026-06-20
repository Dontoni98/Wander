import { notFound } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { createClient } from "@/utils/supabase/server";
import ScanLogger from "./ScanLogger";
import ContactForm from "./ContactForm";
import { Phone, AlertTriangle, MapPin, Lock } from "lucide-react";

const STATUS_STYLES: Record<string, { label: string; bg: string; text: string }> = {
  SAFE:     { label: "Safe",     bg: "bg-emerald-100", text: "text-emerald-700" },
  LOST:     { label: "LOST",     bg: "bg-amber-100",   text: "text-amber-700"   },
  FOUND:    { label: "Found",    bg: "bg-blue-100",    text: "text-blue-700"    },
  DECEASED: { label: "Deceased", bg: "bg-slate-100",   text: "text-slate-600"   },
};

export default async function PublicScanPage(props: PageProps<"/t/[public_code]">) {
  const { public_code } = await props.params;
  const supabase = await createClient();

  const { data: tag } = await supabase
    .from("nfc_tags")
    .select("tag_id, status")
    .eq("public_code", public_code)
    .single();

  if (!tag || tag.status === "DISABLED") notFound();

  // Determine if the tag has been claimed by an owner
  const { data: ownership } = await supabase
    .from("tag_ownerships")
    .select("ownership_id")
    .eq("tag_id", tag.tag_id)
    .is("released_at", null)
    .maybeSingle();

  const isClaimed = !!ownership;

  const { data: assignment } = await supabase
    .from("tag_assignments")
    .select("pet_id")
    .eq("tag_id", tag.tag_id)
    .is("unassigned_at", null)
    .single();

  let pet: Record<string, string> | null = null;
  let owner: { display_name: string | null; phone: string | null } | null = null;

  if (assignment) {
    const { data: petData } = await supabase
      .from("pets")
      .select("pet_id, name, species, breed, color, birth_date, public_notes, image_url, pet_status, owner_id")
      .eq("pet_id", assignment.pet_id)
      .single();

    if (petData) {
      pet = petData;
      const { data: ownerData } = await supabase
        .from("profiles")
        .select("display_name, phone")
        .eq("id", petData.owner_id)
        .single();
      owner = ownerData;
    }
  }

  const isLost = pet?.pet_status === "LOST";
  const status = STATUS_STYLES[pet?.pet_status ?? "SAFE"] ?? STATUS_STYLES.SAFE;

  return (
    <div className="min-h-screen bg-slate-50">
      <ScanLogger publicCode={public_code} />

      {/* LOST banner */}
      {isLost && (
        <div className="bg-amber-500 text-white px-4 py-3 flex items-center justify-center gap-2 text-sm font-semibold">
          <AlertTriangle size={16} />
          This pet is LOST — please contact the owner
        </div>
      )}

      <div className="max-w-md mx-auto px-4 py-8">

        {/* Unclaimed — show lock screen instead of pet profile */}
        {!isClaimed && (
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8 text-center">
            <div className="flex items-center justify-center w-14 h-14 rounded-full bg-teal-50 mx-auto mb-4">
              <Lock size={28} className="text-teal-600" />
            </div>
            <h2 className="text-xl font-bold text-slate-900 mb-2">Tag not activated</h2>
            <p className="text-slate-500 text-sm mb-6 leading-relaxed">
              If you purchased this WanderTag, activate it now to link it to your pet.
              You&apos;ll need the activation code printed on your packaging insert.
            </p>
            <Link
              href={`/activate?tag=${encodeURIComponent(public_code)}`}
              className="inline-flex items-center justify-center w-full bg-teal-600 hover:bg-teal-700 text-white px-5 py-3 rounded-xl font-medium text-sm transition-colors"
            >
              Activate this tag
            </Link>
            <p className="text-xs text-slate-400 mt-4 font-mono">{public_code}</p>
          </div>
        )}

        {/* Claimed — show pet profile */}
        {isClaimed && (
          <>
            {pet ? (
              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                {pet.image_url ? (
                  <div className="relative h-56 w-full">
                    <Image
                      src={pet.image_url}
                      alt={pet.name}
                      fill
                      className="object-cover"
                    />
                  </div>
                ) : (
                  <div className="h-32 bg-gradient-to-br from-teal-400 to-teal-600 flex items-center justify-center">
                    <span className="text-6xl">🐾</span>
                  </div>
                )}

                <div className="p-6">
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <h1 className="text-2xl font-bold text-slate-900">{pet.name}</h1>
                      <p className="text-slate-500 text-sm mt-0.5">
                        {[pet.breed, pet.species, pet.color].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                    <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${status.bg} ${status.text}`}>
                      {status.label}
                    </span>
                  </div>

                  {pet.public_notes && (
                    <p className="text-slate-600 text-sm leading-relaxed mb-4 bg-slate-50 rounded-lg px-4 py-3">
                      {pet.public_notes}
                    </p>
                  )}

                  {owner && (
                    <div className="border-t border-slate-100 pt-4 space-y-3">
                      <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">Owner</p>
                      {owner.display_name && (
                        <p className="text-slate-700 font-medium">{owner.display_name}</p>
                      )}
                      {owner.phone && (
                        <a
                          href={`tel:${owner.phone}`}
                          className="flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white px-4 py-3 rounded-xl transition-colors font-medium text-sm w-full justify-center"
                        >
                          <Phone size={16} />
                          Call {owner.phone}
                        </a>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8 text-center">
                <div className="text-4xl mb-4">🏷️</div>
                <h2 className="text-lg font-semibold text-slate-900 mb-2">Tag not assigned</h2>
                <p className="text-slate-500 text-sm">This tag hasn&apos;t been linked to a pet yet.</p>
              </div>
            )}

            <div className="mt-3 flex items-center gap-1.5 text-xs text-slate-400 justify-center">
              <MapPin size={12} />
              Scan location may be shared with the owner
            </div>

            <div className="mt-6">
              <ContactForm publicCode={public_code} petName={pet?.name ?? "this pet"} />
            </div>
          </>
        )}

        <p className="text-center text-xs text-slate-400 mt-8">
          Powered by{" "}
          <span className="font-medium text-teal-600">WanderTag</span>
        </p>
      </div>
    </div>
  );
}
