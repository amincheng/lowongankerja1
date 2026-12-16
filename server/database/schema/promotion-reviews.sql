ALTER TABLE candidate_promotions
  ADD COLUMN IF NOT EXISTS summary_blocks jsonb CHECK (jsonb_typeof(summary_blocks) = 'array'),
  ADD COLUMN IF NOT EXISTS review_version uuid,
  ADD COLUMN IF NOT EXISTS review_ready boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS candidate_promotions_review_idx
  ON candidate_promotions (id DESC) WHERE review_version IS NOT NULL AND review_ready;
