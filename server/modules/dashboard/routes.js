import { Router } from 'express';
import { requireSuperAdmin, sessionUser } from '../auth/routes.js';
import { pool } from '../../database/pool.js';
import { adminOverview, employerOverview, seekerOverview, supportOverview } from './queries.js';

export const dashboard = Router();

const overviewForRole = {
  super_admin: adminOverview,
  support: supportOverview,
  employer: employerOverview,
  job_seeker: seekerOverview
};

dashboard.get('/', async (req, res) => {
  const user = await sessionUser(req);
  if (!user) return res.status(401).json({ error: 'Masuk untuk membuka dashboard.' });
  const overview = overviewForRole[user.role];
  if (!overview) return res.status(403).json({ error: 'Dashboard tidak tersedia untuk peran ini.' });

  res.json({ role: user.role, ...await overview(user.id) });
});

dashboard.get('/maintenance-history', requireSuperAdmin, async (req, res) => {
  const { scope = 'deployment', before } = req.query;
  if (!['deployment', 'database'].includes(scope) || (before !== undefined &&
      (typeof before !== 'string' || !/^[1-9]\d{0,18}$/.test(before) || BigInt(before) > 9223372036854775807n))) {
    return res.status(400).json({ error: 'Filter riwayat tidak valid.' });
  }
  const operations = scope === 'deployment' ? ['deployment'] : ['migration', 'database_update'];
  const { rows } = await pool.query(
    `SELECT id, operation, release, stage, status, started_at AS "startedAt", finished_at AS "finishedAt"
     FROM maintenance_history
     WHERE operation = ANY($1::text[]) AND ($2::bigint IS NULL OR id < $2)
     ORDER BY id DESC LIMIT 21`,
    [operations, before ?? null]
  );
  res.json({ entries: rows.slice(0, 20), next: rows.length > 20 ? rows[19].id : null });
});
