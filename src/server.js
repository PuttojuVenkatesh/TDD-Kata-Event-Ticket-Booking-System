import 'dotenv/config';
import { createApp } from './app.js';
import { createPool } from './db.js';

const { DATABASE_URL, JWT_SECRET, JWT_EXPIRES_IN = '1d', PORT = '3000' } = process.env;
if (!DATABASE_URL) throw new Error('DATABASE_URL must be set.');
if (!JWT_SECRET || JWT_SECRET.length < 32) throw new Error('JWT_SECRET must be set to at least 32 characters.');

const pool = createPool(DATABASE_URL);
const app = createApp({ pool, jwtSecret: JWT_SECRET, jwtExpiresIn: JWT_EXPIRES_IN });
const server = app.listen(Number(PORT), () => console.log(`API listening on port ${PORT}`));

async function shutdown() {
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
