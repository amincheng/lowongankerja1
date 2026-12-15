UPDATE users
SET email = demo.local_part || '@lowongan1.com'
FROM (VALUES
  ('admin', 'super_admin'),
  ('pelamar', 'job_seeker'),
  ('rekruter', 'employer'),
  ('support', 'support')
) AS demo(local_part, role)
WHERE users.role = demo.role
  AND users.email = demo.local_part || '@lowongankerja1.com';
