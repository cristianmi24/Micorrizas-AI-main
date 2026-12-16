import { createHash, createHmac, randomBytes, randomUUID } from 'node:crypto';
import { isIP } from 'node:net';
import type { Request, RequestHandler, Response, Router } from 'express';
import type { Pool, PoolClient } from 'pg';
import { hashPassword, validPassword, verifyPassword } from './passwords.js';

type Role = 'admin' | 'user';
interface AuthUser {
  id: number;
  email: string;
  name: string;
  role: Role;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
      sessionHash?: string;
    }
  }
}

class RequestError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

const SESSION_MS = 8 * 60 * 60 * 1000;
const passwordMessage = 'Usa entre 15 y 128 caracteres y confirma la misma contraseña.';
const userProjection = `id, email, name, role, status,
  created_at AS "createdAt", last_login_at AS "lastLoginAt", deleted_at AS "deletedAt"`;

export function normalizeEmail(email: unknown) {
  return typeof email === 'string' ? email.trim().toLowerCase() : '';
}

export function validEmail(email: string) {
  return email.length <= 254 && /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(email) &&
    !email.endsWith('@deleted.invalid') && !/[\u0000-\u001f\u007f]/.test(email);
}

function safeName(name: unknown) {
  return typeof name === 'string' ? name.trim() : '';
}

function checkProfile(email: string, name: string) {
  if (!validEmail(email) || !name || name.length > 100 || /[\u0000-\u001f\u007f]/.test(name)) {
    throw new RequestError(400, 'Ingresa un nombre y un correo electrónico válidos.');
  }
}

function checkPassword(password: unknown, confirmation: unknown): asserts password is string {
  if (!validPassword(password) || password !== confirmation) throw new RequestError(400, passwordMessage);
}

export function clientAddress(req: Request) {
  const address = req.get('x-vercel-forwarded-for') || '';
  return process.env.VERCEL === '1' && isIP(address) ? address : req.ip || 'unknown';
}

function route(handler: (req: Request, res: Response) => Promise<unknown>): RequestHandler {
  return (req, res, next) => {
    handler(req, res).catch((error) => {
      if (error instanceof RequestError) return res.status(error.status).json({ error: error.message });
      if (error?.code === '23505') return res.status(409).json({ error: 'El correo ya está asociado a una cuenta.' });
      next(error);
    });
  };
}

async function transaction<T>(db: Pool, work: (client: PoolClient) => Promise<T>) {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

async function audit(client: Pool | PoolClient, action: string, actor: string, details: object, req: Request) {
  await client.query(
    'INSERT INTO audit_logs (action, actor_email, details, ip_address) VALUES ($1, $2, $3, $4)',
    [action, actor, JSON.stringify(details), clientAddress(req)],
  );
}

export function createAccounts(db: Pool, secret: string) {
  const production = process.env.NODE_ENV === 'production' ||
    (process.env.VERCEL === '1' && process.env.VERCEL_ENV !== 'development');
  const sessionCookie = (req: Request) => {
    const localDocker = process.env.VERCEL !== '1' && ['localhost', '127.0.0.1', '[::1]'].includes(req.hostname);
    const secure = req.secure || Boolean(process.env.APP_ORIGIN?.startsWith('https://')) || (production && !localDocker);
    return {
      cookie: secure ? '__Host-micorrizas' : 'micorrizas_dev',
      cookieOptions: { secure, httpOnly: true, sameSite: 'strict' as const, path: '/' },
    };
  };

  const requireSameOrigin: RequestHandler = (req, res, next) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
    const host = req.get('host');
    const origin = req.get('origin');
    const { cookieOptions: { secure } } = sessionCookie(req);
    const allowed = process.env.APP_ORIGIN || (host && `${secure ? 'https' : 'http'}://${host}`);
    if (!allowed || origin !== allowed || req.get('sec-fetch-site') === 'cross-site') {
      return res.status(403).json({ error: 'Origen de solicitud no permitido.' });
    }
    if (!req.is('application/json')) return res.status(415).json({ error: 'Se requiere una solicitud JSON.' });
    next();
  };

  const authenticate: RequestHandler = (req, res, next) => {
    const { cookie, cookieOptions } = sessionCookie(req);
    const token = req.get('cookie')?.split(';').map(value => value.trim())
      .find(value => value.startsWith(`${cookie}=`))?.slice(cookie.length + 1);
    if (!token || !/^[a-f0-9]{64}$/.test(token)) {
      return res.status(401).json({ error: 'Inicia sesión para continuar.' });
    }
    const hash = createHash('sha256').update(token).digest('hex');
    db.query<AuthUser>(`
      SELECT u.id, u.email, u.name, u.role FROM user_sessions s
      JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = $1 AND s.expires_at > clock_timestamp() AND u.status = 'active'
    `, [hash]).then(({ rows }) => {
      if (!rows[0]) {
        res.clearCookie(cookie, cookieOptions);
        return res.status(401).json({ error: 'La sesión ya no está activa.' });
      }
      req.user = rows[0];
      req.sessionHash = hash;
      next();
    }, next);
  };

  const admin: RequestHandler = (req, res, next) => {
    if (req.user?.role === 'admin') return next();
    res.status(403).json({ error: 'Se requiere una cuenta administradora.' });
  };

  async function limit(key: string, maximum: number) {
    const bucket = createHmac('sha256', secret).update(key).digest('hex');
    const { rows } = await db.query(`
      INSERT INTO auth_limits (bucket, count, expires_at)
      VALUES ($1, 1, clock_timestamp() + interval '10 minutes')
      ON CONFLICT (bucket) DO UPDATE SET
        count = CASE WHEN auth_limits.expires_at <= clock_timestamp() THEN 1 ELSE LEAST(auth_limits.count + 1, 1000) END,
        expires_at = CASE WHEN auth_limits.expires_at <= clock_timestamp() THEN EXCLUDED.expires_at ELSE auth_limits.expires_at END
      RETURNING count
    `, [bucket]);
    if (rows[0].count > maximum) throw new RequestError(429, 'Demasiados intentos. Intenta de nuevo en unos minutos.');
    if (Math.random() < 0.01) {
      await db.query('DELETE FROM auth_limits WHERE expires_at <= clock_timestamp()');
    }
  }

  const limitPrediction: RequestHandler = (req, res, next) => {
    limit(`prediction:${req.user!.id}`, 20).then(() => next(), (error) => {
      if (error instanceof RequestError) return res.status(error.status).json({ error: error.message });
      next(error);
    });
  };

  async function adminChange(req: Request, change: (client: PoolClient) => Promise<unknown>) {
    await limit(`admin:${req.user!.id}`, 20);
    const password = req.body?.adminPassword;
    if (typeof password !== 'string' || Buffer.byteLength(password) > 512) {
      throw new RequestError(400, 'Confirma tu contraseña de administrador.');
    }
    const { rows } = await db.query('SELECT password_hash FROM users WHERE id = $1', [req.user!.id]);
    const hash = rows[0]?.password_hash;
    if (!(await verifyPassword(password, hash))) throw new RequestError(403, 'Contraseña de administrador incorrecta.');
    return transaction(db, async (client) => {
      await client.query('SELECT pg_advisory_xact_lock(420832)');
      const actor = await client.query(`SELECT 1 FROM users u JOIN user_sessions s ON s.user_id = u.id
        WHERE u.id = $1 AND u.password_hash = $2 AND u.role = 'admin' AND u.status = 'active'
          AND s.token_hash = $3 AND s.expires_at > clock_timestamp() FOR UPDATE OF u`,
      [req.user!.id, hash, req.sessionHash]);
      if (!actor.rowCount) throw new RequestError(401, 'La sesión ya no está activa.');
      return change(client);
    });
  }

  function registerRoutes(api: Router) {
    api.post('/api/register', route(async (req, res) => {
      await limit(`register:${clientAddress(req)}`, 8);
      const { password, confirmation } = req.body ?? {};
      const email = normalizeEmail(req.body?.email);
      const name = safeName(req.body?.name);
      checkProfile(email, name);
      checkPassword(password, confirmation);
      const hash = await hashPassword(password);
      await transaction(db, async (client) => {
        const result = await client.query(`
          INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, 'user')
          ON CONFLICT (LOWER(email)) DO NOTHING RETURNING id
        `, [name, email, hash]);
        if (result.rows[0]) await audit(client, 'account_registered', email, { userId: result.rows[0].id }, req);
      });
      res.status(202).json({ message: 'Ya puedes intentar iniciar sesión con tu correo y contraseña.' });
    }));

    api.post('/api/login', route(async (req, res) => {
      await limit(`login-ip:${clientAddress(req)}`, 40);
      const email = normalizeEmail(req.body?.email);
      const password = req.body?.password;
      if (!validEmail(email) || typeof password !== 'string' || !password || Buffer.byteLength(password) > 512) {
        throw new RequestError(401, 'Correo o contraseña incorrectos.');
      }
      await limit(`login-account:${email}`, 12);
      const { rows } = await db.query('SELECT id, status, password_hash FROM users WHERE LOWER(email) = $1', [email]);
      const account = rows[0];
      if (!(await verifyPassword(password, account?.password_hash)) || account?.status !== 'active') {
        throw new RequestError(401, 'Correo o contraseña incorrectos.');
      }

      const token = randomBytes(32).toString('hex');
      const tokenHash = createHash('sha256').update(token).digest('hex');
      const nextHash = account.password_hash.startsWith('$2') ? await hashPassword(password) : account.password_hash;
      const user = await transaction(db, async (client) => {
        const update = await client.query<AuthUser>(`
          UPDATE users SET last_login_at = clock_timestamp(), password_hash = $4
          WHERE id = $1 AND password_hash = $2 AND LOWER(email) = $3 AND status = 'active'
          RETURNING id, email, name, role
        `, [account.id, account.password_hash, email, nextHash]);
        if (!update.rows[0]) throw new RequestError(401, 'Correo o contraseña incorrectos.');
        await client.query(`DELETE FROM user_sessions WHERE user_id = $1 AND expires_at <= clock_timestamp()`, [account.id]);
        await client.query(`
          INSERT INTO user_sessions (token_hash, user_id, expires_at)
          VALUES ($1, $2, clock_timestamp() + interval '8 hours')
        `, [tokenHash, account.id]);
        await audit(client, 'login_success', email, { userId: account.id }, req);
        return update.rows[0];
      });
      const { cookie, cookieOptions } = sessionCookie(req);
      res.cookie(cookie, token, { ...cookieOptions, maxAge: SESSION_MS }).json({ user });
    }));

    api.get('/api/session', authenticate, (req, res) => res.json({ user: req.user }));
    api.post('/api/logout', authenticate, route(async (req, res) => {
      await db.query('DELETE FROM user_sessions WHERE token_hash = $1', [req.sessionHash]);
      const { cookie, cookieOptions } = sessionCookie(req);
      res.clearCookie(cookie, cookieOptions).status(204).end();
    }));

    api.get('/api/users', authenticate, admin, route(async (req, res) => {
      const offset = Number(req.query.offset ?? 0);
      if (!Number.isSafeInteger(offset) || offset < 0 || offset > 1_000_000) {
        throw new RequestError(400, 'Página inválida.');
      }
      const { rows } = await db.query(`
        SELECT ${userProjection}, (SELECT COUNT(*)::int FROM predictions WHERE owner_id = users.id) AS "predictionCount"
        FROM users ORDER BY created_at DESC, id DESC LIMIT 51 OFFSET $1
      `, [offset]);
      await audit(db, 'users_list_view', req.user!.email, { offset }, req);
      res.json({ users: rows.slice(0, 50), hasMore: rows.length > 50 });
    }));

    api.post('/api/users', authenticate, admin, route(async (req, res) => {
      const { role, password, confirmation } = req.body ?? {};
      const email = normalizeEmail(req.body?.email);
      const name = safeName(req.body?.name);
      checkProfile(email, name);
      checkPassword(password, confirmation);
      if (role !== 'admin' && role !== 'user') throw new RequestError(400, 'Rol inválido.');
      const user = await adminChange(req, async (client) => {
        const { rows } = await client.query(`
          INSERT INTO users (email, name, password_hash, role) VALUES ($1, $2, $3, $4)
          RETURNING ${userProjection}
        `, [email, name, await hashPassword(password), role]);
        await audit(client, 'account_created', req.user!.email, { userId: rows[0].id, role }, req);
        return rows[0];
      });
      res.status(201).json({ user });
    }));

    api.patch('/api/users', authenticate, admin, route(async (req, res) => {
      const { id, role, status, password, confirmation } = req.body ?? {};
      const email = normalizeEmail(req.body?.email);
      const name = safeName(req.body?.name);
      checkProfile(email, name);
      if (password !== undefined && password !== '') checkPassword(password, confirmation);
      if (!Number.isInteger(id) || id < 1 || id > 2147483647 ||
          !['admin', 'user'].includes(role) || !['active', 'suspended', 'inactive'].includes(status)) {
        throw new RequestError(400, 'Cuenta, estado o rol inválido.');
      }
      if (id === req.user!.id && (role !== 'admin' || status !== 'active')) {
        throw new RequestError(409, 'Tu propia cuenta debe conservar el acceso administrativo.');
      }
      const user = await adminChange(req, async (client) => {
        const { rows: [before] } = await client.query(`
          SELECT role, status, email FROM users WHERE id = $1 AND status <> 'deleted' FOR UPDATE
        `, [id]);
        if (!before) throw new RequestError(404, 'Cuenta no encontrada.');
        const hash = password ? await hashPassword(password) : null;
        const { rows } = await client.query(`
          UPDATE users SET name = $2, email = $3, role = $4, status = $5,
            password_hash = COALESCE($6, password_hash)
          WHERE id = $1 RETURNING ${userProjection}
        `, [id, name, email, role, status, hash]);
        const revoked = Boolean(hash || before.role !== role || before.status !== status || before.email !== email);
        if (revoked) await client.query('DELETE FROM user_sessions WHERE user_id = $1', [id]);
        await audit(client, 'account_updated', req.user!.email, { userId: id, role, status, revoked }, req);
        return rows[0];
      });
      res.json({ user });
    }));

    api.delete('/api/users', authenticate, admin, route(async (req, res) => {
      const id = req.body?.id;
      if (!Number.isInteger(id) || id < 1 || id > 2147483647) throw new RequestError(400, 'Cuenta inválida.');
      if (id === req.user!.id) throw new RequestError(409, 'Tu propia cuenta no se puede eliminar.');
      await adminChange(req, async (client) => {
        const result = await client.query(`
          UPDATE users SET status = 'deleted', role = 'user', deleted_at = clock_timestamp(),
            name = 'Cuenta eliminada', email = $2, password_hash = 'deleted'
          WHERE id = $1 AND status <> 'deleted'
        `, [id, `${randomUUID()}@deleted.invalid`]);
        if (!result.rowCount) throw new RequestError(404, 'Cuenta no encontrada.');
        await client.query('DELETE FROM user_sessions WHERE user_id = $1', [id]);
        await audit(client, 'account_deleted', req.user!.email, { userId: id }, req);
      });
      res.status(204).end();
    }));
  }

  return { registerRoutes, authenticate, admin, requireSameOrigin, limitPrediction };
}
