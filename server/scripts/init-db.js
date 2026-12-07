import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import config from '../src/config.js';
import { closeDb, query } from '../src/db.js';

const schemaPath = resolve(config.serverRoot, '..', 'db', 'schema.sql');

try {
  const schema = await readFile(schemaPath, 'utf8');
  await query(schema);
  const check = await query(
    `SELECT table_name FROM information_schema.tables
     WHERE table_schema = 'public' AND table_name IN ('submissions', 'documents')
     ORDER BY table_name`,
  );
  console.log(
    `Database schema applied. Tables: ${check.rows.map((row) => row.table_name).join(', ')}`,
  );
} catch (error) {
  console.error('Failed to initialise database schema:', error.message);
  process.exitCode = 1;
} finally {
  await closeDb();
}
