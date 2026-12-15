BEGIN;

ALTER TABLE job_seeker_profiles
  ADD COLUMN IF NOT EXISTS marital_status text
    CHECK (marital_status IN ('single', 'married', 'divorced', 'widowed')),
  ADD COLUMN IF NOT EXISTS height_cm numeric(4, 1) CHECK (height_cm > 0 AND height_cm <= 300),
  ADD COLUMN IF NOT EXISTS weight_kg numeric(4, 1) CHECK (weight_kg > 0 AND weight_kg <= 700),
  ADD COLUMN IF NOT EXISTS religion text CHECK (char_length(religion) BETWEEN 1 AND 80),
  ADD COLUMN IF NOT EXISTS residence_status text
    CHECK (residence_status IN ('owned', 'rented', 'hosted', 'employer_provided'));

COMMIT;
