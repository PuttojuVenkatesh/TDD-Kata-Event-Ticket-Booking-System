import 'dotenv/config';
import { hashPassword } from '../src/auth.js';
import { createPool } from '../src/db.js';

const { DATABASE_URL, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
if (!DATABASE_URL || !ADMIN_EMAIL || !ADMIN_PASSWORD) {
  throw new Error('DATABASE_URL, ADMIN_EMAIL, and ADMIN_PASSWORD must be set.');
}
if (ADMIN_PASSWORD.length < 8) throw new Error('ADMIN_PASSWORD must be at least 8 characters.');

const pool = createPool(DATABASE_URL);
try {
  const passwordHash = await hashPassword(ADMIN_PASSWORD);
  await pool.query(
    `INSERT INTO users (email, password_hash, role)
     VALUES ($1, $2, 'admin')
     ON CONFLICT (email) DO UPDATE
     SET role = 'admin', password_hash = EXCLUDED.password_hash`,
    [ADMIN_EMAIL.trim().toLowerCase(), passwordHash]
  );
  console.log(`Admin account is ready for ${ADMIN_EMAIL}.`);
} finally {
  await pool.end();
}
