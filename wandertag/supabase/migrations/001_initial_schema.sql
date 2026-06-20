-- ============================================================
-- WanderTag Initial Schema
-- ============================================================

-- ──────────────────────────────────────────────────────────
-- EXTENSIONS
-- ──────────────────────────────────────────────────────────
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ──────────────────────────────────────────────────────────
-- TABLES
-- ──────────────────────────────────────────────────────────

-- 1. profiles (mirrors auth.users)
CREATE TABLE profiles (
  id             UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email          TEXT NOT NULL,
  display_name   TEXT,
  phone          TEXT,
  created_at     TIMESTAMPTZ DEFAULT NOW()
);

-- 2. pets
CREATE TABLE pets (
  pet_id       UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  owner_id     UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  name         TEXT NOT NULL,
  species      TEXT,
  breed        TEXT,
  color        TEXT,
  birth_date   DATE,
  public_notes TEXT,
  medical_notes TEXT,
  image_url    TEXT,
  pet_status   TEXT NOT NULL DEFAULT 'SAFE'
                 CHECK (pet_status IN ('SAFE', 'LOST', 'FOUND', 'DECEASED')),
  created_at   TIMESTAMPTZ DEFAULT NOW()
);

-- 3. nfc_tags (physical WanderTag product)
CREATE TABLE nfc_tags (
  tag_id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  public_code       TEXT NOT NULL UNIQUE,
  nfc_uid           TEXT NOT NULL UNIQUE,
  fdxb_chip_number  TEXT UNIQUE,
  status            TEXT NOT NULL DEFAULT 'ACTIVE'
                      CHECK (status IN ('ACTIVE', 'LOST', 'STOLEN', 'DISABLED')),
  manufactured_at   TIMESTAMPTZ,
  created_at        TIMESTAMPTZ DEFAULT NOW()
);

-- 4. activation_codes (hash-only, one-time use)
CREATE TABLE activation_codes (
  activation_id  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tag_id         UUID NOT NULL REFERENCES nfc_tags(tag_id) ON DELETE CASCADE,
  code_hash      TEXT NOT NULL,
  issued_at      TIMESTAMPTZ DEFAULT NOW(),
  claimed_at     TIMESTAMPTZ,
  expires_at     TIMESTAMPTZ,
  is_active      BOOLEAN NOT NULL DEFAULT TRUE
);

-- 5. tag_ownerships (full history, one active owner at a time)
CREATE TABLE tag_ownerships (
  ownership_id  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tag_id        UUID NOT NULL REFERENCES nfc_tags(tag_id) ON DELETE CASCADE,
  user_id       UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  claimed_at    TIMESTAMPTZ DEFAULT NOW(),
  released_at   TIMESTAMPTZ
);

-- Enforce single active owner per tag
CREATE UNIQUE INDEX idx_tag_ownerships_active
  ON tag_ownerships(tag_id)
  WHERE released_at IS NULL;

-- 6. tag_assignments (which pet wears which tag)
CREATE TABLE tag_assignments (
  assignment_id  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tag_id         UUID NOT NULL REFERENCES nfc_tags(tag_id) ON DELETE CASCADE,
  pet_id         UUID NOT NULL REFERENCES pets(pet_id) ON DELETE CASCADE,
  assigned_at    TIMESTAMPTZ DEFAULT NOW(),
  unassigned_at  TIMESTAMPTZ
);

-- Enforce single active pet assignment per tag
CREATE UNIQUE INDEX idx_tag_assignments_active
  ON tag_assignments(tag_id)
  WHERE unassigned_at IS NULL;

-- 7. tag_scans
CREATE TABLE tag_scans (
  scan_id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tag_id          UUID NOT NULL REFERENCES nfc_tags(tag_id) ON DELETE CASCADE,
  scanned_at      TIMESTAMPTZ DEFAULT NOW(),
  latitude        DOUBLE PRECISION,
  longitude       DOUBLE PRECISION,
  accuracy_meters DOUBLE PRECISION,
  user_agent      TEXT,
  ip_address      INET,
  referrer        TEXT
);

-- 8. contact_messages (scanner → owner messaging)
CREATE TABLE contact_messages (
  message_id      UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tag_id          UUID NOT NULL REFERENCES nfc_tags(tag_id) ON DELETE CASCADE,
  sender_name     TEXT NOT NULL,
  sender_phone    TEXT,
  sender_email    TEXT,
  message_text    TEXT NOT NULL,
  sent_at         TIMESTAMPTZ DEFAULT NOW(),
  owner_notified  BOOLEAN NOT NULL DEFAULT FALSE
);

-- 9. subscriptions (Stripe-ready)
CREATE TABLE subscriptions (
  subscription_id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id                   UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  plan_type                 TEXT NOT NULL DEFAULT 'FREE'
                              CHECK (plan_type IN ('FREE', 'PREMIUM')),
  status                    TEXT NOT NULL DEFAULT 'ACTIVE'
                              CHECK (status IN ('ACTIVE', 'CANCELLED', 'EXPIRED', 'PAST_DUE')),
  started_at                TIMESTAMPTZ DEFAULT NOW(),
  expires_at                TIMESTAMPTZ,
  payment_provider          TEXT,                     -- 'stripe'
  provider_subscription_id  TEXT,                     -- Stripe subscription ID
  stripe_customer_id        TEXT                      -- Stripe customer ID
);

-- ──────────────────────────────────────────────────────────
-- INDEXES (performance)
-- ──────────────────────────────────────────────────────────
CREATE INDEX idx_pets_owner_id          ON pets(owner_id);
CREATE INDEX idx_tag_scans_tag_id       ON tag_scans(tag_id);
CREATE INDEX idx_tag_scans_scanned_at   ON tag_scans(scanned_at DESC);
CREATE INDEX idx_contact_messages_tag   ON contact_messages(tag_id);
CREATE INDEX idx_subscriptions_user_id  ON subscriptions(user_id);

-- ──────────────────────────────────────────────────────────
-- AUTH TRIGGER: auto-create profile on signup
-- ──────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO profiles (id, email)
  VALUES (NEW.id, NEW.email)
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- ──────────────────────────────────────────────────────────
-- ROW LEVEL SECURITY
-- ──────────────────────────────────────────────────────────
ALTER TABLE profiles         ENABLE ROW LEVEL SECURITY;
ALTER TABLE pets             ENABLE ROW LEVEL SECURITY;
ALTER TABLE nfc_tags         ENABLE ROW LEVEL SECURITY;
ALTER TABLE activation_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE tag_ownerships   ENABLE ROW LEVEL SECURITY;
ALTER TABLE tag_assignments  ENABLE ROW LEVEL SECURITY;
ALTER TABLE tag_scans        ENABLE ROW LEVEL SECURITY;
ALTER TABLE contact_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions    ENABLE ROW LEVEL SECURITY;

-- ── profiles ──────────────────────────────────────────────
CREATE POLICY "Users read own profile"
  ON profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Users update own profile"
  ON profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- ── pets ──────────────────────────────────────────────────
-- Owners full access
CREATE POLICY "Owners manage their pets"
  ON pets FOR ALL
  USING (auth.uid() = owner_id)
  WITH CHECK (auth.uid() = owner_id);

-- Public can read non-sensitive fields via the public pet view
-- (medical_notes excluded — enforced in the log-scan Edge Function)
CREATE POLICY "Public read pet basic info"
  ON pets FOR SELECT
  USING (true);

-- ── nfc_tags ──────────────────────────────────────────────
-- Anyone can look up a tag by public_code (NFC scan flow)
CREATE POLICY "Public read nfc_tags"
  ON nfc_tags FOR SELECT
  USING (true);

-- Tag owners can update status (via Edge Function with service role)
-- Direct updates by authenticated owners limited to status field only
-- (status changes go through Edge Functions in practice)

-- ── activation_codes ──────────────────────────────────────
-- No direct access — all operations via Edge Functions (service role)

-- ── tag_ownerships ────────────────────────────────────────
CREATE POLICY "Owners read own tag ownerships"
  ON tag_ownerships FOR SELECT
  USING (auth.uid() = user_id);

-- ── tag_assignments ───────────────────────────────────────
-- Public read needed for NFC scan lookup chain
CREATE POLICY "Public read tag assignments"
  ON tag_assignments FOR SELECT
  USING (true);

-- Owners manage assignments for their own pets
CREATE POLICY "Owners manage tag assignments"
  ON tag_assignments FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM pets
      WHERE pets.pet_id = tag_assignments.pet_id
        AND pets.owner_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM pets
      WHERE pets.pet_id = tag_assignments.pet_id
        AND pets.owner_id = auth.uid()
    )
  );

-- ── tag_scans ─────────────────────────────────────────────
-- Insert via Edge Function (service role) — no anon insert policy needed

-- Owners read scans for their tags
CREATE POLICY "Owners read their tag scans"
  ON tag_scans FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM tag_ownerships
      WHERE tag_ownerships.tag_id  = tag_scans.tag_id
        AND tag_ownerships.user_id = auth.uid()
        AND tag_ownerships.released_at IS NULL
    )
  );

-- ── contact_messages ──────────────────────────────────────
-- Insert via Edge Function (service role)

-- Owners read messages for their tags
CREATE POLICY "Owners read contact messages"
  ON contact_messages FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM tag_ownerships
      WHERE tag_ownerships.tag_id  = contact_messages.tag_id
        AND tag_ownerships.user_id = auth.uid()
        AND tag_ownerships.released_at IS NULL
    )
  );

-- ── subscriptions ─────────────────────────────────────────
CREATE POLICY "Users read own subscription"
  ON subscriptions FOR SELECT
  USING (auth.uid() = user_id);

-- Subscription writes handled by Edge Functions (service role)
