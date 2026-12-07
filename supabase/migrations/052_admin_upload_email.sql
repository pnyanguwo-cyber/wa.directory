-- Migration 052: optional email on the admin mass-upload queue.
--
-- The businesses table gained `email` (migration 051) for registrations where
-- the owner volunteered one. Bulk-pasted entries could not carry it, so an
-- email written in the paste was lost. The reviewer sees and corrects this
-- column before approving; it is never required and never guessed.

ALTER TABLE admin_upload_queue ADD COLUMN IF NOT EXISTS email TEXT NOT NULL DEFAULT '';
