-- Per-message delivery receipts for the admin chat ticks.
--
-- Only outbound rows sent through the tracked helper carry a wamid; the
-- webhook's status callback quotes it back, so `delivery_status` becomes:
--   sent → single tick, delivered → double tick, read → blue double tick.
-- Failed sends are marked too and rendered distinctly.
ALTER TABLE bot_messages ADD COLUMN IF NOT EXISTS wamid TEXT;
ALTER TABLE bot_messages ADD COLUMN IF NOT EXISTS delivery_status TEXT;

CREATE INDEX IF NOT EXISTS idx_bot_messages_wamid
  ON bot_messages (wamid)
  WHERE wamid IS NOT NULL;
