-- Migration 047: one flat activity stream for the admin dashboard.
--
-- The admin already has per-table views (stats_events, bot_searches,
-- admin_audit_log, ...), but no single ordered answer to "what is happening
-- right now?". This table is that answer: every view, search, click, sign-in,
-- edit and failure is appended here with a human-readable line, so the feed in
-- the bottom-right corner can poll one cursor instead of stitching four
-- sources together.
--
-- Append-only and best-effort: a failed insert is swallowed by the logger, it
-- must never break the page, bot reply or save that produced the event.

CREATE TABLE IF NOT EXISTS activity_events (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  -- site_view | profile_view | search_web | search_whatsapp | click_whatsapp |
  -- click_call | click_website | qr_scan | share | chat_open | portal_login |
  -- portal_signup | admin_login | site_change | listing_change | payment |
  -- error | failed_login
  kind TEXT NOT NULL,
  -- web | whatsapp | portal | admin | system
  channel TEXT NOT NULL DEFAULT '',
  -- Display name or phone of whoever acted; '' when anonymous.
  actor TEXT NOT NULL DEFAULT '',
  business_id UUID REFERENCES businesses(id) ON DELETE SET NULL,
  business_name TEXT NOT NULL DEFAULT '',
  -- The one line the feed shows.
  summary TEXT NOT NULL DEFAULT '',
  -- Structured extras (query, fields changed, ip, ...) for the expandable row.
  detail JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- The feed reads newest-first from a cursor (`id > after`).
CREATE INDEX IF NOT EXISTS idx_activity_events_id ON activity_events (id DESC);
CREATE INDEX IF NOT EXISTS idx_activity_events_created ON activity_events (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activity_events_business ON activity_events (business_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activity_events_kind ON activity_events (kind, created_at DESC);

-- Audit trail: admin-only, same lockdown as every other PII table.
ALTER TABLE activity_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON activity_events FROM anon, authenticated;
