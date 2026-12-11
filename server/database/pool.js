import pg from 'pg';

export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL ||
    (process.env.NODE_ENV === 'production' ? undefined : 'postgresql://karir:karir@localhost:5432/loker1')
});
