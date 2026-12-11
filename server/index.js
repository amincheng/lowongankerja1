import express from 'express';
import { fileURLToPath } from 'node:url';
import { pool } from './db.js';

const app = express();
app.use(express.json({ limit: '16kb' }));

app.get('/api/jobs', async (req, res) => {
  const { q = '', category = '', location = '', type = '', sort = '' } = req.query;
  if ([q, category, location, type, sort].some(value => typeof value !== 'string' || value.length > 120)) {
    return res.status(400).json({ error: 'Filter pencarian tidak valid.' });
  }

  const { rows } = await pool.query(
    `SELECT * FROM jobs
     WHERE strpos(lower(concat_ws(' ', title, company, category)), lower($1)) > 0
       AND ($2 = '' OR category = $2)
       AND strpos(lower(concat_ws(' ', location, arrangement)), lower($3)) > 0
       AND ($4 = '' OR employment_type = $4)
     ORDER BY CASE WHEN $5 = 'oldest' THEN posted_at END ASC, posted_at DESC, id DESC`,
    [q.trim(), category, location.trim(), type, sort]
  );
  res.json(rows);
});

app.post('/api/jobs/:slug/applications', async (req, res) => {
  const { name, email, portfolio = '', message } = req.body ?? {};
  if (
    [name, email, portfolio, message].some(value => typeof value !== 'string') ||
    !name.trim() || name.length > 120 ||
    email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
    portfolio.length > 500 || !message.trim() || message.length > 3000
  ) {
    return res.status(400).json({ error: 'Periksa nama, alamat email, dan pesan lamaran.' });
  }

  if (portfolio.trim()) {
    const url = URL.parse(portfolio.trim());
    if (!url || !['http:', 'https:'].includes(url.protocol)) {
      return res.status(400).json({ error: 'Tautan portofolio harus menggunakan HTTP atau HTTPS.' });
    }
  }

  const { rows } = await pool.query(
    `WITH target AS (SELECT id FROM jobs WHERE slug = $1),
          inserted AS (
            INSERT INTO applications (job_id, name, email, portfolio, message)
            SELECT id, $2, $3, $4, $5 FROM target
            ON CONFLICT (job_id, email) DO NOTHING RETURNING id
          )
     SELECT EXISTS (SELECT 1 FROM target) AS job_exists,
            EXISTS (SELECT 1 FROM inserted) AS submitted`,
    [req.params.slug, name.trim(), email.trim().toLowerCase(), portfolio.trim() || null, message.trim()]
  );
  if (!rows[0].job_exists) return res.status(404).json({ error: 'Lowongan tidak ditemukan.' });
  if (!rows[0].submitted) return res.status(409).json({ error: 'Email ini sudah digunakan untuk melamar lowongan ini.' });
  res.status(201).json({ message: 'Lamaranmu berhasil disimpan.' });
});

app.use('/api', (_req, res) => res.status(404).json({ error: 'Endpoint tidak ditemukan.' }));
app.use(express.static(fileURLToPath(new URL('../dist/', import.meta.url))));

app.use((error, _req, res, _next) => {
  if (error.status >= 400 && error.status < 500) {
    return res.status(error.status).json({ error: 'Permintaan tidak valid.' });
  }
  console.error(error);
  res.status(500).json({ error: 'Server sedang mengalami gangguan. Coba lagi sebentar.' });
});

app.listen(process.env.PORT || 3001, () => {
  console.log('KarirKita API berjalan pada port ' + (process.env.PORT || 3001));
});
