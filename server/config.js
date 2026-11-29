import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

// Lightweight .env loader so beginners don't need extra packages
function loadEnvFile(envPath) {
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, 'utf8');
  for (const rawLine of content.split('\n')) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    let value = line.slice(eqIdx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

export function loadServerConfig() {
  loadEnvFile(path.resolve(process.cwd(), '.env'));

  const isProd = process.env.NODE_ENV === 'production';
  const authSecret =
    process.env.AUTH_SECRET ||
    (isProd ? '' : crypto.randomBytes(32).toString('hex'));

  if (isProd && !authSecret) {
    throw new Error(
      'AUTH_SECRET environment variable is required in production.'
    );
  }

  const defaultDbPath = process.env.VERCEL
    ? '/tmp/carecycle.db'
    : path.resolve(process.cwd(), 'server/data/carecycle.db');

  return {
    port: Number(process.env.PORT) || 3001,
    isProd,
    authSecret,
    databasePath: process.env.DATABASE_PATH || defaultDbPath,
    corsOrigin: process.env.CORS_ORIGIN || '*',
    vapidPublicKey: process.env.VAPID_PUBLIC_KEY || '',
    vapidPrivateKey: process.env.VAPID_PRIVATE_KEY || '',
    vapidSubject: process.env.VAPID_SUBJECT || 'mailto:carecycle@example.com',
  };
}

