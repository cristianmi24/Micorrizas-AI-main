import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import { Client } from 'pg';
import { normalizeEmail, validEmail } from '../accounts';
import { hashPassword, validPassword } from '../passwords';

async function createAdmin() {
  const email = normalizeEmail(process.env.ADMIN_EMAIL);
  const name = process.env.ADMIN_NAME?.trim();
  const password = process.env.ADMIN_PASSWORD;
  const connectionString = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  if (!connectionString || !validEmail(email) || !name || name.length > 100 || !validPassword(password)) {
    throw new Error('Configura DATABASE_URL, ADMIN_EMAIL, ADMIN_NAME y ADMIN_PASSWORD (mínimo 15 caracteres).');
  }
  const schema = await readFile(new URL('../schema.sql', import.meta.url), 'utf8');
  const hash = await hashPassword(password);
  const client = new Client({ connectionString, connectionTimeoutMillis: 10000 });
  try {
    await client.connect();
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(420831)');
    await client.query(schema);
    await client.query('SELECT pg_advisory_xact_lock(420832)');
    const { rows } = await client.query(`SELECT EXISTS (SELECT 1 FROM users WHERE role = 'admin' AND status = 'active') AS present`);
    if (rows[0].present) throw new Error('Ya existe una cuenta administradora activa. Gestiona las cuentas desde la aplicación.');
    const created = await client.query(`
      INSERT INTO users (email, name, password_hash, role) VALUES ($1, $2, $3, 'admin')
      ON CONFLICT (LOWER(email)) DO NOTHING RETURNING id
    `, [email, name, hash]);
    if (!created.rowCount) throw new Error('El correo ya está registrado. Usa un correo distinto para la primera cuenta administradora.');
    await client.query(`
      INSERT INTO audit_logs (action, actor_email, details) VALUES ('admin_bootstrapped', $1, $2)
    `, [email, JSON.stringify({ userId: created.rows[0].id })]);
    await client.query('COMMIT');
    console.log('Cuenta administradora creada.');
  } finally {
    await client.end();
  }
}

createAdmin().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
