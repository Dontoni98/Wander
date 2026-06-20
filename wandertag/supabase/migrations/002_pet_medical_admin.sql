-- ============================================================
-- Migration 002: Pet medical fields + admin flag
-- ============================================================

-- Extended pet fields (all optional, all private — never exposed publicly)
ALTER TABLE pets
  ADD COLUMN IF NOT EXISTS blood_type              TEXT,
  ADD COLUMN IF NOT EXISTS medical_history         TEXT,
  ADD COLUMN IF NOT EXISTS insurance_provider      TEXT,
  ADD COLUMN IF NOT EXISTS insurance_policy_number TEXT,
  ADD COLUMN IF NOT EXISTS insurance_expiry_date   DATE;

-- Admin flag on profiles
ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS is_admin BOOLEAN NOT NULL DEFAULT FALSE;
