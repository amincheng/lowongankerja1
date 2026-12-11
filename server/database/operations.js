import { readFile } from 'node:fs/promises';
import { pool } from './pool.js';

export async function runDatabaseOperation(operation, stages) {
  const release = process.env.RELEASE_VERSION || null;
  if (release && !/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/.test(release)) {
    throw new Error('Format RELEASE_VERSION tidak valid.');
  }

  try {
    const client = await pool.connect();
    try {
      await client.query(await readFile(new URL('./schema/maintenance-history.sql', import.meta.url), 'utf8'));
      await client.query('SELECT pg_advisory_lock(138214, 2)');
      const { rows: [{ id }] } = await client.query(
        'INSERT INTO maintenance_history (operation, release, stage) VALUES ($1, $2, $3) RETURNING id',
        [operation, release, stages[0][0]]
      );
      try {
        for (const [stage, run] of stages) {
          await client.query('UPDATE maintenance_history SET stage = $2 WHERE id = $1', [id, stage]);
          await run(client);
        }
        await client.query(
          "UPDATE maintenance_history SET status = 'succeeded', finished_at = clock_timestamp() WHERE id = $1",
          [id]
        );
      } catch (error) {
        try {
          await client.query('ROLLBACK');
          await client.query(
            "UPDATE maintenance_history SET status = 'failed', finished_at = clock_timestamp() WHERE id = $1",
            [id]
          );
        } catch (historyError) {
          console.error('Status operasi database belum dapat diperbarui.', historyError.code ?? '');
        }
        throw error;
      }
    } finally {
      client.release(true);
    }
  } finally {
    await pool.end();
  }
}
