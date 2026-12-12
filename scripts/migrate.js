import 'dotenv/config';
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createPool } from '../src/db.js';

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL must be set.');
const pool = createPool(process.env.DATABASE_URL);
try {
  await pool.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    name TEXT PRIMARY KEY,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`);
  const migrationsDir = fileURLToPath(new URL('../migrations/', import.meta.url));
  const migrations = (await readdir(migrationsDir)).filter((name) => name.endsWith('.sql')).sort();
  for (const name of migrations) {
    const { rows } = await pool.query('SELECT 1 FROM schema_migrations WHERE name = $1', [name]);
    if (rows.length) continue;
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const migration = await readFile(new URL(`../migrations/${name}`, import.meta.url), 'utf8');
      await client.query(migration);
      await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [name]);
      await client.query('COMMIT');
      console.log(`Applied ${name}`);
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
  console.log('Database schema is ready.');
} finally {
  await pool.end();
}
