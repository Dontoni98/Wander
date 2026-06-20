-- ============================================================
-- Migration 003: Role grants
-- Raw SQL migrations don't auto-grant like the Supabase dashboard does.
-- ============================================================

GRANT USAGE ON SCHEMA public TO anon, authenticated;

-- profiles: owners read/update their own row
GRANT SELECT, INSERT, UPDATE         ON profiles          TO authenticated;

-- pets: owners full control
GRANT SELECT, INSERT, UPDATE, DELETE ON pets              TO authenticated;

-- nfc_tags: public read (NFC scan flow), owners update status
GRANT SELECT                         ON nfc_tags          TO anon, authenticated;
GRANT UPDATE                         ON nfc_tags          TO authenticated;

-- activation_codes: service role only (Edge Functions) — no direct client grant

-- tag_ownerships: owners read their own
GRANT SELECT                         ON tag_ownerships    TO authenticated;

-- tag_assignments: public read (scan lookup chain), owners manage
GRANT SELECT                         ON tag_assignments   TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE         ON tag_assignments   TO authenticated;

-- tag_scans: owners read their own (inserts via Edge Function service role)
GRANT SELECT                         ON tag_scans         TO authenticated;

-- contact_messages: owners read their own (inserts via Edge Function service role)
GRANT SELECT                         ON contact_messages  TO authenticated;

-- subscriptions: owners read their own (writes via Edge Function service role)
GRANT SELECT                         ON subscriptions     TO authenticated;
