ALTER TABLE candidate_promotions
  ADD COLUMN IF NOT EXISTS review_decision text CHECK (review_decision IN ('approved', 'changes_requested', 'rejected')),
  ADD COLUMN IF NOT EXISTS review_message text CHECK (char_length(review_message) BETWEEN 1 AND 1000),
  ADD COLUMN IF NOT EXISTS reviewed_at timestamptz,
  ADD COLUMN IF NOT EXISTS reviewed_by integer REFERENCES users(id) ON DELETE SET NULL;
