"use client";

import { useState, useTransition, useRef, useEffect } from "react";
import { Plus, X, Download, Copy, Check, Tag, QrCode } from "lucide-react";
import QRCode from "qrcode";
import { provisionTag, type ProvisionResult } from "@/actions/tags";

type NfcTag = {
  tag_id: string;
  public_code: string;
  nfc_uid: string;
  fdxb_chip_number: string | null;
  status: string;
  created_at: string;
};

type GeneratedTag = {
  publicCode: string;
  activationCode: string;
  qrDataUrl: string;
  activateUrl: string;
};

export default function AdminClient({ existingTags }: { existingTags: NfcTag[] }) {
  const [showForm, setShowForm] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [generated, setGenerated] = useState<GeneratedTag | null>(null);
  const [copied, setCopied] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setGenerated(null);
    const formData = new FormData(e.currentTarget);

    startTransition(async () => {
      const result: ProvisionResult = await provisionTag(formData);

      if (!result.success) {
        setError(result.error);
        return;
      }

      // QR encodes the public NFC URL — NOT the activation code
      const nfcUrl = `${process.env.NEXT_PUBLIC_NFC_BASE_URL ?? "https://contactinfo.wander.pet"}/t/${result.publicCode}`;

      const qrDataUrl = await QRCode.toDataURL(nfcUrl, {
        errorCorrectionLevel: "M",
        margin: 2,
        width: 400,
        color: { dark: "#0f172a", light: "#ffffff" },
      });

      setGenerated({ publicCode: result.publicCode, activationCode: result.activationCode, qrDataUrl, activateUrl: nfcUrl });
      setShowForm(false);
    });
  };

  const downloadQR = () => {
    if (!generated) return;
    const link = document.createElement("a");
    link.download = `wandertag-${generated.publicCode}.png`;
    link.href = generated.qrDataUrl;
    link.click();
  };

  const copyCode = () => {
    if (!generated) return;
    navigator.clipboard.writeText(generated.activationCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const STATUS_STYLES: Record<string, { bg: string; text: string }> = {
    ACTIVE:   { bg: "bg-emerald-100", text: "text-emerald-700" },
    LOST:     { bg: "bg-amber-100",   text: "text-amber-700"   },
    STOLEN:   { bg: "bg-red-100",     text: "text-red-700"     },
    DISABLED: { bg: "bg-slate-100",   text: "text-slate-500"   },
  };

  return (
    <div className="space-y-6">
      <button
        onClick={() => { setShowForm(true); setGenerated(null); setError(""); }}
        className="flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white px-4 py-2.5 rounded-xl text-sm font-medium transition-colors"
      >
        <Plus size={16} /> Provision new tag
      </button>

      {/* Provision form */}
      {showForm && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 max-w-lg">
          <div className="flex items-center justify-between mb-5">
            <h3 className="font-semibold text-slate-900">New WanderTag</h3>
            <button onClick={() => setShowForm(false)} className="text-slate-400 hover:text-slate-600">
              <X size={20} />
            </button>
          </div>
          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">NFC UID *</label>
              <input
                name="nfc_uid"
                required
                placeholder="e.g. 04:A1:B2:C3:D4:E5:F6"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent"
              />
              <p className="text-xs text-slate-400 mt-1">7-byte UID from the NTAG213 chip.</p>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">FDX-B chip number</label>
              <input
                name="fdxb_chip_number"
                placeholder="Optional microchip number"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Activation code expires in (days)</label>
              <input
                name="expires_in_days"
                type="number"
                defaultValue={365}
                min={1}
                max={3650}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent"
              />
            </div>

            {error && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{error}</p>}

            <div className="flex gap-2 pt-1">
              <button type="button" onClick={() => setShowForm(false)}
                className="flex-1 border border-slate-200 text-slate-600 py-2.5 rounded-lg text-sm hover:bg-slate-50 transition-colors">
                Cancel
              </button>
              <button type="submit" disabled={isPending}
                className="flex-1 bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white py-2.5 rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2">
                <QrCode size={15} />
                {isPending ? "Generating…" : "Generate QR code"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Generated QR result */}
      {generated && (
        <div className="bg-white rounded-2xl border border-teal-200 p-6 max-w-lg">
          <div className="flex items-center gap-2 mb-4 text-teal-700">
            <Check size={18} className="text-teal-600" />
            <span className="font-semibold">Tag provisioned!</span>
          </div>

          <div className="flex gap-6 items-start">
            {/* QR Code */}
            <div className="shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={generated.qrDataUrl}
                alt={`QR code for ${generated.publicCode}`}
                className="w-40 h-40 rounded-xl border border-slate-200"
              />
              <button
                onClick={downloadQR}
                className="mt-2 w-full flex items-center justify-center gap-1.5 text-xs text-slate-600 hover:text-teal-600 hover:bg-teal-50 py-1.5 rounded-lg border border-slate-200 transition-colors"
              >
                <Download size={12} /> Download PNG
              </button>
            </div>

            {/* Details */}
            <div className="flex-1 space-y-3 min-w-0">
              <div>
                <p className="text-xs text-slate-400 mb-0.5">Public code</p>
                <p className="font-mono font-semibold text-slate-900">{generated.publicCode}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400 mb-0.5">Activation code</p>
                <div className="flex items-center gap-2">
                  <p className="font-mono text-xs text-slate-700 truncate">{generated.activationCode}</p>
                  <button onClick={copyCode} className="shrink-0 text-slate-400 hover:text-teal-600 transition-colors">
                    {copied ? <Check size={14} className="text-teal-600" /> : <Copy size={14} />}
                  </button>
                </div>
                <p className="text-xs text-slate-400 mt-1">XXXX-XXXX format. Print on packaging insert only. Never embed in a URL.</p>
              </div>
              <div>
                <p className="text-xs text-slate-400 mb-0.5">NFC URL (encoded in QR)</p>
                <p className="font-mono text-xs text-slate-500 break-all">{generated.activateUrl}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Existing tags table */}
      {existingTags.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100">
            <h3 className="font-semibold text-slate-900 text-sm">All provisioned tags</h3>
          </div>
          <table className="w-full text-sm">
            <thead className="bg-slate-50">
              <tr>
                <th className="text-left px-5 py-3 text-xs font-medium text-slate-500 uppercase tracking-wider">Public code</th>
                <th className="text-left px-5 py-3 text-xs font-medium text-slate-500 uppercase tracking-wider">NFC UID</th>
                <th className="text-left px-5 py-3 text-xs font-medium text-slate-500 uppercase tracking-wider">Chip</th>
                <th className="text-left px-5 py-3 text-xs font-medium text-slate-500 uppercase tracking-wider">Status</th>
                <th className="text-left px-5 py-3 text-xs font-medium text-slate-500 uppercase tracking-wider">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {existingTags.map((tag) => {
                const s = STATUS_STYLES[tag.status] ?? STATUS_STYLES.ACTIVE;
                return (
                  <tr key={tag.tag_id} className="hover:bg-slate-50">
                    <td className="px-5 py-3 font-mono text-xs font-semibold text-slate-900">{tag.public_code}</td>
                    <td className="px-5 py-3 font-mono text-xs text-slate-500">{tag.nfc_uid}</td>
                    <td className="px-5 py-3 font-mono text-xs text-slate-400">{tag.fdxb_chip_number ?? "—"}</td>
                    <td className="px-5 py-3">
                      <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${s.bg} ${s.text}`}>{tag.status}</span>
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-400">
                      {new Date(tag.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
