import { Router } from 'express';
import { sessionUser } from '../auth/routes.js';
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
