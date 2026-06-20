import { createClient } from "@/utils/supabase/server";
import { MessageSquare, Phone, Mail } from "lucide-react";

type Message = {
  message_id: string;
  tag_id: string;
  sender_name: string;
  sender_phone: string | null;
  sender_email: string | null;
  message_text: string;
  sent_at: string;
  nfc_tags: { public_code: string } | null;
};

export default async function MessagesPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const { data: ownerships } = await supabase
    .from("tag_ownerships")
    .select("tag_id")
    .eq("user_id", user!.id)
    .is("released_at", null);

  const tagIds = ownerships?.map((o) => o.tag_id) ?? [];

  const { data: messages } = tagIds.length
    ? await supabase
        .from("contact_messages")
        .select("*, nfc_tags(public_code)")
        .in("tag_id", tagIds)
        .order("sent_at", { ascending: false })
    : { data: [] as Message[] };

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-slate-900">Messages</h1>
        <p className="text-slate-500 text-sm mt-1">Messages sent by people who found your pet.</p>
      </div>

      {!messages?.length ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-200 p-12 text-center">
          <MessageSquare size={32} className="text-slate-300 mx-auto mb-3" />
          <p className="text-slate-500 text-sm">No messages yet.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {(messages as Message[]).map((msg) => (
            <div key={msg.message_id} className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="flex items-start justify-between mb-3">
                <div>
                  <p className="font-semibold text-slate-900">{msg.sender_name}</p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Tag: <span className="font-mono">{msg.nfc_tags?.public_code ?? "—"}</span>
                    {" · "}
                    {new Date(msg.sent_at).toLocaleDateString("en-US", {
                      month: "short", day: "numeric", hour: "2-digit", minute: "2-digit",
                    })}
                  </p>
                </div>
              </div>

              <p className="text-sm text-slate-700 leading-relaxed mb-4 bg-slate-50 px-4 py-3 rounded-lg">
                {msg.message_text}
              </p>

              <div className="flex gap-3 flex-wrap">
                {msg.sender_phone && (
                  <a
                    href={`tel:${msg.sender_phone}`}
                    className="flex items-center gap-1.5 text-xs text-teal-600 hover:bg-teal-50 px-3 py-1.5 rounded-lg border border-teal-200 transition-colors"
                  >
                    <Phone size={12} /> {msg.sender_phone}
                  </a>
                )}
                {msg.sender_email && (
                  <a
                    href={`mailto:${msg.sender_email}`}
                    className="flex items-center gap-1.5 text-xs text-teal-600 hover:bg-teal-50 px-3 py-1.5 rounded-lg border border-teal-200 transition-colors"
                  >
                    <Mail size={12} /> {msg.sender_email}
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
