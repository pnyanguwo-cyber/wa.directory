-- Migration 045: Human handovers for conversations the AI got wrong.
--
-- When the bot keeps misreading a person (an owner asking for "my website" and
-- getting a product search, a complaint, three failed attempts, or an explicit
-- "let me talk to a person"), the conversation is handed to a human and the
-- handover is recorded here. The chat transcript itself stays in bot_messages,
-- so the portal shows the full story without copying it.
--
-- One row per handover; the same person can be handed over more than once, and
-- the history is what tells us which intents the bot keeps failing.

CREATE TABLE IF NOT EXISTS support_handovers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  phone TEXT NOT NULL DEFAULT '',
  business_id UUID REFERENCES businesses(id) ON DELETE SET NULL,
  business_name TEXT DEFAULT '',
  -- misunderstood | owner_question | complaint | human_requested | stuck | other
  reason TEXT NOT NULL DEFAULT 'other',
  note TEXT DEFAULT '',
  source TEXT NOT NULL DEFAULT 'bot',   -- bot | dashboard
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved')),
  resolution TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_support_handovers_open ON support_handovers (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_support_handovers_phone ON support_handovers (phone, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_support_handovers_business ON support_handovers (business_id);

-- Admin-only, same lockdown as every other PII table.
ALTER TABLE support_handovers ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON support_handovers FROM anon, authenticated;
