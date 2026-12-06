-- Add optional email column to businesses (used when captured from image/text at registration)
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS email TEXT DEFAULT '';
