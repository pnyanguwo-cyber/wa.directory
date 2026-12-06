-- Migration 050: Per-listing short links.
--
-- Owners are sent the profile link in every verification message. The full
-- `/business/<slug>` URL is long, and a slug can change; the team creates a
-- stable shortcut (bit.ly, is.gd, a branded domain…) from the suggested name
-- shown in Admin → Listings, then pastes the resulting URL back onto the
-- listing. From then on every message — go-live, approval, trial, delivery
-- alerts, the verification trail — uses that stored short link.
--
-- `short_name` keeps the alias that was copied out of the portal, so a link
-- can be recreated later if the shortener ever loses it.
--
-- Additive and safe to re-run. The public `/u/<username>` shortcut needs no
-- column: it resolves the username to the listing on demand.

ALTER TABLE businesses ADD COLUMN IF NOT EXISTS short_url TEXT NOT NULL DEFAULT '';
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS short_name TEXT NOT NULL DEFAULT '';
