import { runDatabaseOperation } from './operations.js';

const [name, ...extra] = process.argv.slice(2);
if (extra.length || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/.test(name ?? '')) {
  throw new Error('Gunakan npm run db:update -- <nama-update> dan kirim SQL melalui stdin.');
}

await runDatabaseOperation('database_update', [[name, async client => {
  process.stdin.setEncoding('utf8');
  let sql = '';
  for await (const chunk of process.stdin) sql += chunk;
  if (!sql.trim()) throw new Error('SQL tidak boleh kosong.');
  await client.query(sql);
}]]);
