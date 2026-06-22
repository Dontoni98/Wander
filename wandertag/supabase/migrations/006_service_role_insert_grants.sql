-- ============================================================
-- Migration 006: Explicit INSERT grants for service_role
-- ============================================================
-- Edge Functions use the service_role key via supabaseAdmin().
-- In projects using custom migrations the default-privilege grants
-- that Supabase normally applies may not cover these tables, so we
-- grant INSERT explicitly. This is safe — service_role bypasses RLS
-- but still needs object-level privileges in some project configs.

GRANT INSERT ON contact_messages TO service_role;
GRANT INSERT ON tag_scans        TO service_role;
