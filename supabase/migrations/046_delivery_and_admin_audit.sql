-- Migration 046: Did the owner actually get the verification message?
--
-- `notify_ok` only means Meta accepted the send. Meta still accepts a message
-- for a number that has no WhatsApp, is offline for days, or blocks us — and
-- then the delivery receipt arrives as `failed` with a reason. These columns
-- keep that receipt next to the message itself, so the portal and the bot can
-- say "not delivered" instead of assuming silence means success.
--
-- `admin_audit_log` is the other half: every admin action that is not a
-- verification decision (listing edits, chat holds, replies) used to leave no
-- trace at all, so "who changed the website?" had no answer.

ALTER TABLE verification_log
  ADD COLUMN IF NOT EXISTS delivery_status TEXT NOT NULL DEFAULT 'unknown',
  ADD COLUMN IF NOT EXISTS delivery_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS delivery_error TEXT NOT NULL DEFAULT '';

-- delivered | read are final; accepted is "Meta took it, waiting for a receipt".
CREATE INDEX IF NOT EXISTS idx_verification_log_delivery
  ON verification_log (delivery_status, created_at DESC);

-- Receipts carry the recipient number, not our row id, so this is how a
-- status webhook finds the message it is about.
CREATE INDEX IF NOT EXISTS idx_verification_log_notify_to
  ON verification_log (notify_to, created_at DESC);

CREATE TABLE IF NOT EXISTS admin_audit_log (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  -- dashboard | bot | payment | system
  actor TEXT NOT NULL DEFAULT '',
  -- WhatsApp number of the admin who acted, '' when the action came from the
  -- shared dashboard login and no acting admin was picked.
  actor_phone TEXT NOT NULL DEFAULT '',
  -- portal | whatsapp
  channel TEXT NOT NULL DEFAULT '',
  -- verify | unverify | edit | resend | hold | release | reply
  action TEXT NOT NULL,
  business_id UUID REFERENCES businesses(id) ON DELETE SET NULL,
  business_name TEXT NOT NULL DEFAULT '',
  -- Human-readable "what changed": "website: — → https://…".
  detail TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_created ON admin_audit_log (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_audit_business ON admin_audit_log (business_id, created_at DESC);

-- Admin-only, same lockdown as every other portal/PII table.
ALTER TABLE admin_audit_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON admin_audit_log FROM anon, authenticated;
