import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const { Pool } = pg;

const LOCAL_FALLBACK = 'postgresql://xcore:xcore_secret@localhost:5432/xcore_db';

function sanitizeConnString(raw: string): string {
  const trimmed = raw.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

/**
 * Return sorted DB-related env var NAMES (never values) for safe diagnostics.
 */
export function listDetectedDbEnvKeys(): string[] {
  return Object.keys(process.env)
    .filter(
      (k) =>
        Boolean(process.env[k]) &&
        /(DATABASE|POSTGRES|NEON|PGHOST|PGDATABASE|DB_)/i.test(k) &&
        !/(PASSWORD|SECRET|TOKEN|KEY)/i.test(k)
    )
    .sort();
}

/**
 * Vercel's Neon/Postgres integrations may inject variables with a custom prefix
 * (e.g. database "db-neon-xcore" -> DB_NEON_XCORE_DATABASE_URL) or custom names.
 */
function resolveConnectionString(): { url: string; source: string } {
  const preferred = [
    'DATABASE_URL',
    'POSTGRES_URL',
    'NEON_DATABASE_URL',
    'DATABASE_URL_UNPOOLED',
    'POSTGRES_URL_NON_POOLING',
    'POSTGRES_PRISMA_URL',
    'POSTGRES_URL_NO_SSL',
  ];
  for (const key of preferred) {
    const raw = process.env[key];
    if (raw) {
      const cleaned = sanitizeConnString(raw);
      if (cleaned) return { url: cleaned, source: key };
    }
  }

  const suffixes = [
    '_DATABASE_URL',
    '_POSTGRES_URL',
    '_DATABASE_URL_UNPOOLED',
    '_POSTGRES_URL_NON_POOLING',
    '_POSTGRES_PRISMA_URL',
    '_POSTGRES_URL_NO_SSL',
  ];
  const envKeys = Object.keys(process.env);
  for (const suffix of suffixes) {
    const key = envKeys.find(
      (k) => k.toUpperCase().endsWith(suffix) && Boolean(process.env[k])
    );
    if (key) {
      const cleaned = sanitizeConnString(process.env[key] as string);
      if (cleaned) return { url: cleaned, source: key };
    }
  }

  for (const key of envKeys) {
    const raw = process.env[key];
    if (!raw) continue;
    const cleaned = sanitizeConnString(raw);
    const lower = cleaned.toLowerCase();
    if (lower.startsWith('postgres://') || lower.startsWith('postgresql://')) {
      return { url: cleaned, source: key };
    }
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
  dbConnected: boolean;
  postgisInstalled: boolean;
  postgisVersion?: string;
  runtime: string;
  envSource: string;
  schemaReady: boolean;
  detectedDbEnvKeys?: string[];
  hint?: string;
}> {
  const runtime = isServerless ? 'vercel-serverless' : 'node-server';
  if (isServerless && connectionSource === 'local-fallback') {
    return {
      ok: false,
      dbConnected: false,
      postgisInstalled: false,
      runtime,
      envSource: connectionSource,
      schemaReady: false,
      detectedDbEnvKeys: listDetectedDbEnvKeys(),
      hint: 'Vercel chưa truyền biến kết nối Neon vào deployment này. Vào Vercel → Storage → db-neon-xcore → Connect Project (chọn Production) hoặc thêm biến DATABASE_URL trong Settings → Environment Variables, sau đó Redeploy.',
    };
  }

  await pool.query('SELECT 1');
  const dbConnected = true;

  const extRes = await pool.query(
    "SELECT extversion FROM pg_extension WHERE extname = 'postgis'"
  );
  let postgisInstalled = extRes.rows.length > 0;
  let postgisVersion: string | undefined;
  if (postgisInstalled) {
    try {
      const vRes = await pool.query('SELECT PostGIS_Version() AS version');
      postgisVersion = vRes.rows[0]?.version || extRes.rows[0]?.extversion;
    } catch {
      postgisVersion = extRes.rows[0]?.extversion;
    }
  }

  const tbl = await pool.query(
    "SELECT to_regclass('public.game_catalog') IS NOT NULL AS ready"
  );
  const schemaReady = Boolean(tbl.rows[0]?.ready);
  const ok = postgisInstalled && schemaReady;

  let hint: string | undefined;
  if (!postgisInstalled) {
    hint =
      'Đã kết nối Neon nhưng chưa bật PostGIS và chưa tạo bảng. Hãy chạy toàn bộ file db/supabase_neon_full_setup.sql trong Neon SQL Editor.';
  } else if (!schemaReady) {
    hint =
      'Đã kết nối Neon + PostGIS nhưng chưa có bảng dữ liệu. Hãy chạy toàn bộ file db/supabase_neon_full_setup.sql trong Neon SQL Editor.';
  }

  return {
    ok,
    dbConnected,
    postgisInstalled,
    postgisVersion,
    runtime,
    envSource: connectionSource,
    schemaReady,
    detectedDbEnvKeys: ok ? undefined : listDetectedDbEnvKeys(),
    hint,
  };
}
