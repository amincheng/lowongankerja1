ALTER TABLE companies ADD COLUMN IF NOT EXISTS whatsapp text NOT NULL DEFAULT ''
  CHECK (whatsapp = '' OR whatsapp ~ '^[1-9][0-9]{7,14}$');
