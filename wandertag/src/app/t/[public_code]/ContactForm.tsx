"use client";

import { useState } from "react";
import { MessageCircle, Send, CheckCircle } from "lucide-react";

export default function ContactForm({ publicCode, petName }: { publicCode: string; petName: string }) {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ sender_name: "", sender_phone: "", sender_email: "", message_text: "" });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/contact-owner`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
            Authorization: `Bearer ${process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!}`,
          },
          body: JSON.stringify({ public_code: publicCode, ...form }),
        }
      );

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error ?? "Failed to send message");
      }

      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  if (sent) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center">
        <CheckCircle size={32} className="text-teal-600 mx-auto mb-3" />
        <p className="font-semibold text-slate-900">Message sent!</p>
        <p className="text-sm text-slate-500 mt-1">The owner has been notified.</p>
      </div>
    );
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="w-full flex items-center justify-center gap-2 border-2 border-dashed border-slate-200 hover:border-teal-300 hover:bg-teal-50 text-slate-500 hover:text-teal-600 rounded-2xl py-4 text-sm font-medium transition-colors"
      >
        <MessageCircle size={18} />
        Send a message to the owner
      </button>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6">
      <h3 className="font-semibold text-slate-900 mb-1">Message the owner</h3>
      <p className="text-sm text-slate-500 mb-4">Let them know you found {petName}.</p>

      <form onSubmit={handleSubmit} className="space-y-3">
        <input
          required
          type="text"
          placeholder="Your name *"
          value={form.sender_name}
          onChange={(e) => setForm({ ...form, sender_name: e.target.value })}
          className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-slate-900 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent transition"
        />
        <input
          type="tel"
          placeholder="Your phone (optional)"
          value={form.sender_phone}
          onChange={(e) => setForm({ ...form, sender_phone: e.target.value })}
          className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-slate-900 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent transition"
        />
        <input
          type="email"
          placeholder="Your email (optional)"
          value={form.sender_email}
          onChange={(e) => setForm({ ...form, sender_email: e.target.value })}
          className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-slate-900 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent transition"
        />
        <textarea
          required
          rows={3}
          placeholder="Where did you find them? Any other details…"
          value={form.message_text}
          onChange={(e) => setForm({ ...form, message_text: e.target.value })}
          className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-slate-900 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent transition resize-none"
        />

        {error && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{error}</p>}

        <div className="flex gap-2 pt-1">
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="flex-1 border border-slate-200 text-slate-600 py-2.5 rounded-lg text-sm font-medium hover:bg-slate-50 transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className="flex-1 bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white py-2.5 rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2"
          >
            <Send size={14} />
            {loading ? "Sending…" : "Send message"}
          </button>
        </div>
      </form>
    </div>
  );
}
