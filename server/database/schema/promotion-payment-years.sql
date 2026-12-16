BEGIN;

ALTER TABLE promotion_settings ADD COLUMN IF NOT EXISTS paid_years integer NOT NULL DEFAULT 2
  CHECK (paid_years BETWEEN 1 AND 100);
ALTER TABLE candidate_promotions ADD COLUMN IF NOT EXISTS payment_years integer
  CHECK (payment_years BETWEEN 1 AND 100);

COMMIT;
