import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import bcrypt from 'bcryptjs';

const options = { N: 65_536, r: 8, p: 2, maxmem: 72 * 1024 * 1024 };
const dummySalt = Buffer.alloc(16);
const dummyKey = Buffer.alloc(64);

function derive(password: string, salt: Buffer) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, 64, options, (error, key) => error ? reject(error) : resolve(key));
  });
}

export function validPassword(password: unknown): password is string {
  return typeof password === 'string' && Array.from(password).length >= 15 &&
    Array.from(password).length <= 128 && Buffer.byteLength(password) <= 512 &&
    ![ '123456789012345', 'passwordpassword', 'contraseñacontraseña' ].includes(password.toLowerCase());
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = await derive(password, salt);
  return `scrypt:${salt.toString('hex')}:${key.toString('hex')}`;
}

export async function verifyPassword(password: string, hash?: string) {
  if (hash?.startsWith('$2')) return bcrypt.compare(password, hash);
  const parts = hash?.match(/^scrypt:([a-f0-9]{32}):([a-f0-9]{128})$/);
  const key = await derive(password, parts ? Buffer.from(parts[1], 'hex') : dummySalt);
  return timingSafeEqual(key, parts ? Buffer.from(parts[2], 'hex') : dummyKey) && !!parts;
}
