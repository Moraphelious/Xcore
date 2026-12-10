import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const { Pool } = pg;

const LOCAL_FALLBACK = 'postgresql://xcore:xcore_secret@localhost:5432/xcore_db';

/**
 * Vercel's Neon/Postgres integrations may inject variables with a custom prefix
 * (e.g. database "db-neon-xcore" -> DB_NEON_XCORE_DATABASE_URL). Detect them all.
 */
function resolveConnectionString(): { url: string; source: string } {
  const preferred = [
    'DATABASE_URL',
    'POSTGRES_URL',
    'DATABASE_URL_UNPOOLED',
    'POSTGRES_URL_NON_POOLING',
    'POSTGRES_PRISMA_URL',
  ];
  for (const key of preferred) {
    if (process.env[key]) return { url: process.env[key] as string, source: key };
  }
  const suffixes = ['_DATABASE_URL', '_POSTGRES_URL', '_DATABASE_URL_UNPOOLED', '_POSTGRES_URL_NON_POOLING'];
  for (const suffix of suffixes) {
    const key = Object.keys(process.env).find((k) => k.endsWith(suffix) && process.env[k]);
    if (key) return { url: process.env[key] as string, source: key };
  }
  return { url: LOCAL_FALLBACK, source: 'local-fallback' };
}

const resolved = resolveConnectionString();
const connectionString = resolved.url;
export const connectionSource = resolved.source;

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
  envSource: string;
  schemaReady: boolean;
  hint?: string;
}> {
  const runtime = isServerless ? 'vercel-serverless' : 'node-server';
  if (isServerless && connectionSource === 'local-fallback') {
    return {
      ok: false,
      runtime,
      envSource: connectionSource,
      schemaReady: false,
      hint: 'Chưa có biến DATABASE_URL (hoặc *_DATABASE_URL / POSTGRES_URL) trên Vercel. Thêm biến rồi Redeploy.',
    };
  }
  const res = await pool.query('SELECT PostGIS_Version() AS version');
  const tbl = await pool.query("SELECT to_regclass('public.game_catalog') IS NOT NULL AS ready");
  const schemaReady = Boolean(tbl.rows[0]?.ready);
  return {
    ok: schemaReady,
    postgisVersion: res.rows[0]?.version,
    runtime,
    envSource: connectionSource,
    schemaReady,
    hint: schemaReady ? undefined : 'Đã kết nối DB nhưng chưa có bảng. Hãy chạy db/supabase_neon_full_setup.sql trong Neon SQL Editor.',
  };
}
