ALTER TABLE companies ADD COLUMN IF NOT EXISTS opening_template text NOT NULL DEFAULT ''
  CHECK (char_length(opening_template) <= 1000);
