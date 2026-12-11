import { Router } from 'express';
import { sessionUser } from '../auth/routes.js';
import { companies } from '../companies/routes.js';
import { publishJob } from './posting.js';

export const employers = Router();

employers.use(async (req, res, next) => {
  const user = await sessionUser(req);
  if (!user) return res.status(401).json({ error: 'Masuk kembali untuk membuka dashboard pemberi kerja.' });
  if (user.role !== 'employer') return res.status(403).json({ error: 'Fitur ini tersedia untuk pemberi kerja.' });
  res.locals.employerId = user.id;
  res.locals.employerEmail = user.email;
  next();
});

employers.use('/companies', companies);

employers.post('/jobs', publishJob);
