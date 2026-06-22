-- ============================================================
-- Migration 004: Allow anonymous users to check if a tag is claimed
-- ============================================================
-- Without this, the public scan page always sees tag_ownerships as empty
-- (anon role had no grant + no RLS policy), causing the "activate this tag"
-- screen to appear for every scanner even after the tag is claimed.

-- Grant read access to anonymous role
GRANT SELECT ON tag_ownerships TO anon;

-- Allow anyone to check whether a tag has an active owner.
-- We expose no PII: the scan page only reads ownership_id to check existence.
CREATE POLICY "Public check tag claimed"
  ON tag_ownerships FOR SELECT
  USING (true);
