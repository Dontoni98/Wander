"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Tag, CheckCircle, XCircle, Loader, KeyRound } from "lucide-react";
import { createClient } from "@/utils/supabase/client";

export default function ActivateClient({ tag }: { tag: string }) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");
  const [isPending, startTransition] = useTransition();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;

    startTransition(async () => {
      setStatus("loading");
      setMessage("");

      const supabase = createClient();
      const { data: { session } } = await supabase.auth.getSession();

      if (!session) {
        setStatus("error");
        setMessage("Session expired. Please sign in again.");
        return;
      }

      const res = await fetch(
        `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/claim-tag`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({ activation_code: code.trim().toUpperCase().replace(/-/g, ""), tag_public_code: tag }),
        }
      );

      const data = await res.json();

      if (res.ok) {
        setStatus("success");
        setMessage(`Tag ${tag} is now yours!`);
        setTimeout(() => router.push("/dashboard/tags"), 2000);
      } else {
        setStatus("error");
        setMessage(data.error ?? "Failed to claim tag");
      }
    });
  };

  const isLoading = isPending || status === "loading";

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-sm">
          <div className="flex items-center justify-center gap-2 font-semibold text-slate-900 text-lg mb-6">
            <Tag size={22} className="text-teal-600" />
            WanderTag
          </div>

          {status === "success" && (
            <div className="text-center">
              <CheckCircle size={40} className="text-teal-500 mx-auto mb-4" />
              <h2 className="text-lg font-semibold text-slate-900 mb-1">Tag activated!</h2>
              <p className="text-sm text-slate-500">{message}</p>
              <p className="text-xs text-slate-400 mt-3">Redirecting to your tags…</p>
            </div>
          )}

          {status !== "success" && (
            <>
              <div className="flex items-center justify-center w-12 h-12 rounded-full bg-teal-50 mx-auto mb-4">
                <KeyRound size={22} className="text-teal-600" />
              </div>
              <h2 className="text-lg font-semibold text-slate-900 text-center mb-1">
                Activate tag
              </h2>
              <p className="text-sm text-slate-500 text-center mb-6">
                Enter the activation code from your packaging insert to claim{" "}
                <span className="font-mono font-semibold text-slate-700">{tag}</span>.
              </p>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1.5">
                    Activation code
                  </label>
                  <input
                    type="text"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="e.g. A3KX-Q72M"
                    autoComplete="off"
                    spellCheck={false}
                    disabled={isLoading}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent disabled:opacity-60"
                  />
                </div>

                {status === "error" && (
                  <div className="flex items-start gap-2 bg-red-50 text-red-700 text-sm px-3 py-2.5 rounded-lg">
                    <XCircle size={16} className="shrink-0 mt-0.5" />
                    <span>{message}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isLoading || !code.trim()}
                  className="w-full bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white py-2.5 rounded-xl text-sm font-medium transition-colors flex items-center justify-center gap-2"
                >
                  {isLoading ? (
                    <>
                      <Loader size={16} className="animate-spin" />
                      Activating…
                    </>
                  ) : (
                    "Activate tag"
                  )}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
