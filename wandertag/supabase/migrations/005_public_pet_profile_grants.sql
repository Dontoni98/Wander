-- ============================================================
-- Migration 005: Grant anon read access to pets and profiles
-- ============================================================
-- The public scan page needs to read the pet and owner contact info
-- for anonymous users. Existing RLS policies already use USING (true)
-- for pets; profiles needs a new public-read policy as well.
-- Grants were previously only given to the authenticated role.

-- pets: public read (RLS policy "Public read pet basic info" already exists)
GRANT SELECT ON pets TO anon;

-- profiles: public read for owner contact info shown on scan page
GRANT SELECT ON profiles TO anon;

CREATE POLICY "Public read owner contact info"
  ON profiles FOR SELECT
  USING (true);
