-- Migration 044: Append-only verification trail.
--
-- Approvals, trial activations, paid activations, unverifies and rejections
-- each write one row here, with who did it, when, which number was messaged
-- and whether that message actually went out. Until now a verification lived
-- only as a boolean on businesses (verified + listing_activated_at), so once
-- the 24h WhatsApp window closed there was nothing left to fall back on.

CREATE TABLE IF NOT EXISTS verification_log (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  business_id UUID REFERENCES businesses(id) ON DELETE SET NULL,
  business_name TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  -- approved | trial_activated | paid_activated | unverified | rejected
  action TEXT NOT NULL,
  -- dashboard | bot | payment | system
  actor TEXT NOT NULL DEFAULT 'system',
  actor_phone TEXT DEFAULT '',
  reason TEXT DEFAULT '',
  notify_channel TEXT DEFAULT 'none',   -- text | template | none | unknown
  notify_ok BOOLEAN NOT NULL DEFAULT FALSE,
  notify_to TEXT DEFAULT '',
  notify_body TEXT DEFAULT '',
  notify_error TEXT DEFAULT '',
  trial_expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_verification_log_created ON verification_log (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_verification_log_business ON verification_log (business_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_verification_log_phone ON verification_log (phone);

-- Admin-only: same lockdown as every other portal/PII table. The service role
-- bypasses RLS, so the admin API reads it server-side.
ALTER TABLE verification_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON verification_log FROM anon, authenticated;

-- The approval and trial notifiers have always written businesses.admin_note,
-- but the column was never created, so those updates silently failed (which
-- also meant a plain approval never flipped verified). Create it so approval
-- notes are actually stored.
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS admin_note TEXT DEFAULT '';

-- Backfill the trail from what the businesses table still knows: every listing
-- that was ever activated. The message outcome for those is unknown (nothing
-- was logged at the time), which is exactly the gap this table closes.
INSERT INTO verification_log (
  business_id, business_name, phone, action, actor, reason,
  notify_channel, notify_ok, created_at
)
SELECT
  b.id, b.name, COALESCE(b.phone, ''), 'approved', 'system',
  'Backfilled from listing_activated_at — actor and message outcome not recorded',
  'unknown', FALSE, b.listing_activated_at
FROM businesses b
WHERE b.listing_activated_at IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM verification_log v
    WHERE v.business_id = b.id
      AND v.action = 'approved'
      AND v.created_at = b.listing_activated_at
  );
