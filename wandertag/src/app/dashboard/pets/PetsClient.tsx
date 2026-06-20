"use client";

import { useState } from "react";
import { PawPrint, Plus, X, AlertTriangle, ChevronDown, ChevronUp, Lock } from "lucide-react";
import { createClient } from "@/utils/supabase/client";

type Pet = {
  pet_id: string;
  name: string;
  species: string | null;
  breed: string | null;
  color: string | null;
  image_url: string | null;
  pet_status: string;
  public_notes: string | null;
  blood_type: string | null;
  medical_history: string | null;
  insurance_provider: string | null;
  insurance_policy_number: string | null;
  insurance_expiry_date: string | null;
};

type FormState = {
  name: string;
  species: string;
  breed: string;
  color: string;
  public_notes: string;
  blood_type: string;
  medical_history: string;
  insurance_provider: string;
  insurance_policy_number: string;
  insurance_expiry_date: string;
};

const EMPTY_FORM: FormState = {
  name: "", species: "", breed: "", color: "", public_notes: "",
  blood_type: "", medical_history: "",
  insurance_provider: "", insurance_policy_number: "", insurance_expiry_date: "",
};

const STATUS_STYLES: Record<string, { label: string; bg: string; text: string }> = {
  SAFE:     { label: "Safe",     bg: "bg-emerald-100", text: "text-emerald-700" },
  LOST:     { label: "LOST",     bg: "bg-amber-100",   text: "text-amber-700"   },
  FOUND:    { label: "Found",    bg: "bg-blue-100",    text: "text-blue-700"    },
  DECEASED: { label: "Deceased", bg: "bg-slate-100",   text: "text-slate-500"   },
};

const inputCls = "w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent";

export default function PetsClient({ initialPets }: { initialPets: Pet[] }) {
  const [pets, setPets] = useState(initialPets);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [showMedical, setShowMedical] = useState(false);
  const [showInsurance, setShowInsurance] = useState(false);

  const set = (field: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [field]: e.target.value }));

  const closeForm = () => {
    setShowForm(false);
    setForm(EMPTY_FORM);
    setShowMedical(false);
    setShowInsurance(false);
    setError("");
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();

    const payload = Object.fromEntries(
      Object.entries(form).map(([k, v]) => [k, v.trim() === "" ? null : v.trim()])
    );

    const { data, error } = await supabase
      .from("pets")
      .insert({ ...payload, owner_id: user!.id, pet_status: "SAFE" })
      .select()
      .single();

    if (error) {
      setError(error.message);
    } else {
      setPets([data, ...pets]);
      closeForm();
    }
    setLoading(false);
  };

  const updateStatus = async (petId: string, status: string) => {
    const supabase = createClient();
    const { error } = await supabase
      .from("pets")
      .update({ pet_status: status })
      .eq("pet_id", petId);

    if (!error) {
      setPets(pets.map((p) => p.pet_id === petId ? { ...p, pet_status: status } : p));
    }
  };

  return (
    <div className="space-y-4">
      <button
        onClick={() => setShowForm(true)}
        className="flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white px-4 py-2.5 rounded-xl text-sm font-medium transition-colors"
      >
        <Plus size={16} /> Add pet
      </button>

      {/* Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-slate-100 px-6 py-4 flex items-center justify-between rounded-t-2xl">
              <h3 className="font-semibold text-slate-900">Add a pet</h3>
              <button onClick={closeForm} className="text-slate-400 hover:text-slate-600">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleAdd} className="p-6 space-y-5">
              {/* Basic info */}
              <div className="space-y-3">
                <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Basic info</p>
                <input required placeholder="Pet name *" value={form.name} onChange={set("name")} className={inputCls} />
                <div className="grid grid-cols-2 gap-3">
                  <input placeholder="Species" value={form.species} onChange={set("species")} className={inputCls} />
                  <input placeholder="Breed" value={form.breed} onChange={set("breed")} className={inputCls} />
                </div>
                <input placeholder="Color / markings" value={form.color} onChange={set("color")} className={inputCls} />
                <div>
                  <textarea rows={2} placeholder="Public notes (shown when someone scans the tag)"
                    value={form.public_notes} onChange={set("public_notes")}
                    className={`${inputCls} resize-none`} />
                  <p className="text-xs text-slate-400 mt-1">This is visible to anyone who scans your tag.</p>
                </div>
              </div>

              {/* Medical — collapsible */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <button type="button" onClick={() => setShowMedical(!showMedical)}
                  className="w-full flex items-center justify-between px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors">
                  <div className="flex items-center gap-2">
                    <Lock size={14} className="text-slate-400" />
                    Medical information
                    <span className="text-xs font-normal text-slate-400">— private, optional</span>
                  </div>
                  {showMedical ? <ChevronUp size={16} className="text-slate-400" /> : <ChevronDown size={16} className="text-slate-400" />}
                </button>
                {showMedical && (
                  <div className="px-4 pb-4 space-y-3 border-t border-slate-100">
                    <div className="pt-3">
                      <label className="block text-xs text-slate-500 mb-1">Blood type</label>
                      <input placeholder="e.g. DEA 1.1, Type A" value={form.blood_type} onChange={set("blood_type")} className={inputCls} />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-500 mb-1">Medical history</label>
                      <textarea rows={4} placeholder="Conditions, medications, allergies, surgeries…"
                        value={form.medical_history} onChange={set("medical_history")}
                        className={`${inputCls} resize-none`} />
                    </div>
                  </div>
                )}
              </div>

              {/* Insurance — collapsible */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <button type="button" onClick={() => setShowInsurance(!showInsurance)}
                  className="w-full flex items-center justify-between px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors">
                  <div className="flex items-center gap-2">
                    <Lock size={14} className="text-slate-400" />
                    Insurance
                    <span className="text-xs font-normal text-slate-400">— private, optional</span>
                  </div>
                  {showInsurance ? <ChevronUp size={16} className="text-slate-400" /> : <ChevronDown size={16} className="text-slate-400" />}
                </button>
                {showInsurance && (
                  <div className="px-4 pb-4 space-y-3 border-t border-slate-100">
                    <div className="pt-3">
                      <label className="block text-xs text-slate-500 mb-1">Insurance provider</label>
                      <input placeholder="e.g. Petplan, Trupanion" value={form.insurance_provider} onChange={set("insurance_provider")} className={inputCls} />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-500 mb-1">Policy number</label>
                      <input placeholder="Policy / certificate number" value={form.insurance_policy_number} onChange={set("insurance_policy_number")} className={inputCls} />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-500 mb-1">Policy expiry date</label>
                      <input type="date" value={form.insurance_expiry_date} onChange={set("insurance_expiry_date")} className={inputCls} />
                    </div>
                  </div>
                )}
              </div>

              {error && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{error}</p>}

              <div className="flex gap-2">
                <button type="button" onClick={closeForm}
                  className="flex-1 border border-slate-200 text-slate-600 py-2.5 rounded-lg text-sm hover:bg-slate-50 transition-colors">
                  Cancel
                </button>
                <button type="submit" disabled={loading}
                  className="flex-1 bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white py-2.5 rounded-lg text-sm font-medium transition-colors">
                  {loading ? "Saving…" : "Add pet"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Pet list */}
      {pets.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-200 p-12 text-center">
          <PawPrint size={32} className="text-slate-300 mx-auto mb-3" />
          <p className="text-slate-500 text-sm">No pets yet. Add your first pet to get started.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {pets.map((pet) => {
            const s = STATUS_STYLES[pet.pet_status] ?? STATUS_STYLES.SAFE;
            const hasPrivate = pet.blood_type || pet.medical_history || pet.insurance_provider;
            return (
              <div key={pet.pet_id} className="bg-white rounded-2xl border border-slate-200 p-5">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <h3 className="font-semibold text-slate-900">{pet.name}</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {[pet.breed, pet.species, pet.color].filter(Boolean).join(" · ") || "No details"}
                    </p>
                  </div>
                  <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${s.bg} ${s.text}`}>
                    {s.label}
                  </span>
                </div>

                {pet.public_notes && (
                  <p className="text-xs text-slate-500 mb-3 leading-relaxed line-clamp-2">{pet.public_notes}</p>
                )}

                {hasPrivate && (
                  <div className="flex items-center gap-1 text-xs text-slate-400 mb-3">
                    <Lock size={11} />
                    {[pet.blood_type && "Blood type", pet.medical_history && "Medical history", pet.insurance_provider && "Insurance"]
                      .filter(Boolean).join(" · ")}
                  </div>
                )}

                <div className="flex gap-2 pt-2 border-t border-slate-100">
                  {pet.pet_status !== "LOST" && (
                    <button onClick={() => updateStatus(pet.pet_id, "LOST")}
                      className="flex items-center gap-1.5 text-xs text-amber-600 hover:bg-amber-50 px-2.5 py-1.5 rounded-lg transition-colors">
                      <AlertTriangle size={12} /> Mark lost
                    </button>
                  )}
                  {pet.pet_status === "LOST" && (
                    <button onClick={() => updateStatus(pet.pet_id, "SAFE")}
                      className="flex items-center gap-1.5 text-xs text-emerald-600 hover:bg-emerald-50 px-2.5 py-1.5 rounded-lg transition-colors">
                      ✓ Mark safe
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
