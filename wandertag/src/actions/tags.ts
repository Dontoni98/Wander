"use server";

import crypto from "crypto";
import { createClient } from "@/utils/supabase/server";

export type ProvisionResult =
  | { success: true; tagId: string; publicCode: string; activationCode: string }
  | { success: false; error: string };

// 31 unambiguous chars — excludes 0/O/1/I/L to prevent read/type mistakes
const CHARSET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

function randomCode(length: number): string {
  const bytes = crypto.randomBytes(length);
  return Array.from(bytes).map(b => CHARSET[b % CHARSET.length]).join("");
}

export async function provisionTag(formData: FormData): Promise<ProvisionResult> {
  const nfcUid        = (formData.get("nfc_uid") as string)?.trim();
  const fdxbChip      = (formData.get("fdxb_chip_number") as string)?.trim() || null;
  const expiresInDays = parseInt(formData.get("expires_in_days") as string) || 365;

  if (!nfcUid) {
    return { success: false, error: "nfc_uid is required" };
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "Unauthorized" };

  // Auto-generate a random non-enumerable public code (8 chars → ~850B combos)
  const publicCode = randomCode(8);

  // Short human-typeable activation code: XXXX-XXXX (same entropy, dash for readability)
  const rawCode = `${randomCode(4)}-${randomCode(4)}`;

  // Hash the stripped code — dash is cosmetic only; edge function normalizes the same way
  const codeHash = crypto.createHash("sha256").update(rawCode.replace(/-/g, "")).digest("hex");

  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + expiresInDays);

  // Insert nfc_tag
  const { data: tag, error: tagError } = await supabase
    .from("nfc_tags")
    .insert({ public_code: publicCode, nfc_uid: nfcUid, fdxb_chip_number: fdxbChip, status: "ACTIVE" })
    .select("tag_id")
    .single();

  if (tagError) {
    if (tagError.code === "23505") return { success: false, error: "A tag with that NFC UID already exists" };
    return { success: false, error: tagError.message };
  }

  // Insert activation code
  const { error: codeError } = await supabase
    .from("activation_codes")
    .insert({ tag_id: tag.tag_id, code_hash: codeHash, expires_at: expiresAt.toISOString() });

  if (codeError) return { success: false, error: codeError.message };

  return { success: true, tagId: tag.tag_id, publicCode, activationCode: rawCode };
}
