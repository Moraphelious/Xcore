import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const { Pool } = pg;

const connectionString =
  process.env.DATABASE_URL ||
  'postgresql://xcore:xcore_secret@localhost:5432/xcore_db';

const isLocalHost =
  connectionString.includes('@localhost') ||
  connectionString.includes('@127.0.0.1') ||
  connectionString.includes('@postgis');

const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);

const sslConfig =
  process.env.DATABASE_SSL === 'false' || isLocalHost
    ? undefined
    : { rejectUnauthorized: false };

declare global {
  var __xcorePgPool: pg.Pool | undefined;
}

export const pool: pg.Pool =
  globalThis.__xcorePgPool ??
  new Pool({
    connectionString,
    ssl: sslConfig,
    max: isServerless ? 3 : 12,
    idleTimeoutMillis: isServerless ? 15000 : 30000,
    connectionTimeoutMillis: 10000,
  });

if (!globalThis.__xcorePgPool) {
  globalThis.__xcorePgPool = pool;
}

export async function checkDbHealth(): Promise<{
  ok: boolean;
  postgisVersion?: string;
  runtime: string;
}> {
  const res = await pool.query('SELECT PostGIS_Version() AS version');
  return {
    ok: true,
    postgisVersion: res.rows[0]?.version,
    runtime: isServerless ? 'vercel-serverless' : 'node-server',
  };
}
