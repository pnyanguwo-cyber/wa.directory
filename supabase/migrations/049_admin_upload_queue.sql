-- Migration 049: Admin mass-upload queue.
--
-- Agents and admins collect business details in bulk (a text list of shops, a
-- folder of photos). Until now each one had to be typed into the Add Business
-- form, one at a time, and the owner was messaged the moment it was saved.
--
-- This table is the holding area between the paste and the listing: every
-- pasted entry becomes a pending row, an admin reviews them one by one against
-- a live preview, and only an approval writes a `businesses` row and messages
-- the owner. Rejecting an entry leaves the queue (and the directory) clean.

CREATE TABLE IF NOT EXISTS admin_upload_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Everything pasted in one go shares a batch id, so a bad paste can be
  -- recognised and cleared as a group.
  batch_id UUID NOT NULL DEFAULT gen_random_uuid(),
  -- pending | approved | skipped
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'skipped')),

  name TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  -- The number that will own the listing and receive the setup message. Empty
  -- = the listing phone is the owner (same rule as the Add Business form).
  owner_phone TEXT NOT NULL DEFAULT '',
  voice_phone TEXT NOT NULL DEFAULT '',
  whatsapp_username TEXT NOT NULL DEFAULT '',
  categories JSONB NOT NULL DEFAULT '[]'::jsonb,
  city TEXT NOT NULL DEFAULT '',
  area TEXT NOT NULL DEFAULT '',
  bio TEXT NOT NULL DEFAULT '',
  price_range TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  website TEXT NOT NULL DEFAULT '',
  logo_url TEXT NOT NULL DEFAULT '',
  -- Uploaded photos, in order. The first one becomes the listing logo; the
  -- rest go to the generated website's gallery on approval.
  images JSONB NOT NULL DEFAULT '[]'::jsonb,

  -- The exact text this row was parsed from, kept so the reviewer can compare
  -- the structured fields with what was actually pasted.
  source_text TEXT NOT NULL DEFAULT '',
  -- Parser notes for the reviewer ("no phone found", "category not recognised").
  parse_note TEXT NOT NULL DEFAULT '',

  business_id UUID REFERENCES businesses(id) ON DELETE SET NULL,
  owner_notified BOOLEAN NOT NULL DEFAULT FALSE,
  notify_detail TEXT NOT NULL DEFAULT '',
  reviewed_by TEXT NOT NULL DEFAULT '',
  reviewed_at TIMESTAMPTZ,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- The reviewer always works newest-batch-last: pending rows are read in the
-- order they were pasted.
CREATE INDEX IF NOT EXISTS idx_admin_upload_queue_status
  ON admin_upload_queue (status, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_admin_upload_queue_batch
  ON admin_upload_queue (batch_id, created_at ASC);

-- Admin-only, same lockdown as every other portal/PII table. The service role
-- bypasses RLS, so the admin API reads it server-side.
ALTER TABLE admin_upload_queue ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON admin_upload_queue FROM anon, authenticated;
