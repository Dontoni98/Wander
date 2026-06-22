import { corsHeaders, err, json, supabaseAdmin } from "../_shared/supabase.ts";

// Public endpoint: scanner sends a message to the pet owner.
// Stores the message and sends an email notification to the owner.
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const { public_code, sender_name, sender_phone, sender_email, message_text } =
    await req.json();

  if (!public_code || !sender_name || !message_text) {
    return err("public_code, sender_name, and message_text are required");
  }

  const supabase = supabaseAdmin();

  // Resolve tag
  const { data: tag, error: tagError } = await supabase
    .from("nfc_tags")
    .select("tag_id, status")
    .eq("public_code", public_code)
    .single();

  if (tagError || !tag) return err("Tag not found", 404);
  if (tag.status === "DISABLED") return err("This tag is disabled", 403);

  // Store message
  const { error: insertError } = await supabase.from("contact_messages").insert({
    tag_id: tag.tag_id,
    sender_name,
    sender_phone: sender_phone ?? null,
    sender_email: sender_email ?? null,
    message_text,
  });

  if (insertError) return err(`Failed to store message: ${insertError.message}`, 500);

  // Get active owner's email for notification
  const { data: ownership } = await supabase
    .from("tag_ownerships")
    .select("user_id")
    .eq("tag_id", tag.tag_id)
    .is("released_at", null)
    .single();

  if (ownership) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("email, display_name")
      .eq("id", ownership.user_id)
      .single();

    // Get pet name for the notification context
    const { data: assignment } = await supabase
      .from("tag_assignments")
      .select("pet_id")
      .eq("tag_id", tag.tag_id)
      .is("unassigned_at", null)
      .single();

    let petName = "your pet";
    if (assignment) {
      const { data: pet } = await supabase
        .from("pets")
        .select("name")
        .eq("pet_id", assignment.pet_id)
        .single();
      if (pet) petName = pet.name;
    }

    if (profile?.email) {
      await sendEmailNotification({
        to: profile.email,
        ownerName: profile.display_name ?? "Pet Owner",
        petName,
        senderName: sender_name,
        senderPhone: sender_phone,
        senderEmail: sender_email,
        message: message_text,
        tagPublicCode: public_code,
      });
    }
  }

  return json({ success: true });
});

async function sendEmailNotification(params: {
  to: string;
  ownerName: string;
  petName: string;
  senderName: string;
  senderPhone?: string;
  senderEmail?: string;
  message: string;
  tagPublicCode: string;
}) {
  const resendKey = Deno.env.get("RESEND_API_KEY");
  const emailFrom = Deno.env.get("EMAIL_FROM") ?? "noreply@wander.pet";

  if (!resendKey) {
    // Email provider not configured yet — message is stored, owner can check dashboard
    console.log("RESEND_API_KEY not set — skipping email notification");
    return;
  }

  const contactInfo = [
    params.senderPhone ? `Phone: ${params.senderPhone}` : null,
    params.senderEmail ? `Email: ${params.senderEmail}` : null,
  ]
    .filter(Boolean)
    .join("\n");

  const body = `
Hi ${params.ownerName},

Someone found ${params.petName} and sent you a message via WanderTag.

From: ${params.senderName}
${contactInfo}

Message:
"${params.message}"

---
WanderTag — https://contactinfo.wander.pet/t/${params.tagPublicCode}
  `.trim();

  await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${resendKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: emailFrom,
      to: params.to,
      subject: `Someone found ${params.petName}!`,
      text: body,
    }),
  });
}
