-- Migration 048: who brought this business in?
--
-- Agents and admins add listings on behalf of owners, but until now a listing
-- carried no record of who registered it: every row looked self-registered.
-- These columns let the dashboard show what each member contributes, and let
-- the duplicate guard explain who already holds a number.
--
-- `added_via` is deliberately a broad bucket:
--   self   — the owner registered themselves (web form or WhatsApp bot)
--   admin  — signed-in dashboard (an agent or admin)
--   bot    — an admin registered it through the WhatsApp bot on their behalf
--   import — seeded / migrated data
-- Empty string means "not recorded" (rows that predate this migration).

ALTER TABLE businesses
  ADD COLUMN IF NOT EXISTS added_by_phone TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS added_by_name TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS added_via TEXT NOT NULL DEFAULT '';

-- Contribution queries filter by member and date range.
CREATE INDEX IF NOT EXISTS idx_businesses_added_by
  ON businesses (added_by_phone, created_at DESC);

-- Phone lookups for the duplicate guard. Not unique on purpose: older rows can
-- share a number (branches, re-registrations), and a hard constraint would
-- make those rows impossible to edit.
CREATE INDEX IF NOT EXISTS idx_businesses_phone_digits
  ON businesses (phone);
