import { hashPassword } from './modules/auth/routes.js';
import { pool } from './database/pool.js';

if (process.env.NODE_ENV === 'production') {
  throw new Error('Seeder akun contoh hanya tersedia di lingkungan pengembangan.');
}

const demoAccounts = [
  ['admin@lowongan1.com', 'AdminDemo!2026', 'super_admin'],
  ['pelamar@lowongan1.com', 'PelamarDemo!2026', 'job_seeker'],
  ['rekruter@lowongan1.com', 'RekruterDemo!2026', 'employer'],
  ['support@lowongan1.com', 'SupportDemo!2026', 'support']
];

try {
  const hashes = await Promise.all(demoAccounts.map(([, password]) => hashPassword(password)));
  await pool.query(
    `INSERT INTO users (email, password_hash, role)
     VALUES ($1, $2, $3), ($4, $5, $6), ($7, $8, $9), ($10, $11, $12)
     ON CONFLICT (email) DO NOTHING`,
    demoAccounts.flatMap(([email, , role], index) => [email, hashes[index], role])
  );
  await pool.query(
    `INSERT INTO support_access (user_id, permissions)
     SELECT id, ARRAY['view_operations'] FROM users WHERE email = $1 AND role = 'support'
     ON CONFLICT DO NOTHING`,
    [demoAccounts.find(([, , role]) => role === 'support')[0]]
  );
  console.log('Empat akun demo siap.');
} finally {
  await pool.end();
}
