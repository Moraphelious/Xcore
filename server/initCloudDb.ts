import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool } from './db.js';
import { importHanoiRealVenues } from './importHanoiRealVenues.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function initCloudDatabase() {
  const schemaPath = path.resolve(__dirname, '../db/init/01_schema_postgis.sql');
  const seedPath = path.resolve(__dirname, '../db/init/02_seed_vietnam.sql');

  const schemaSql = fs.readFileSync(schemaPath, 'utf8');
  const seedSql = fs.readFileSync(seedPath, 'utf8');

  const client = await pool.connect();
  try {
    console.log('[Xcore DB] Đang khởi tạo PostGIS schema trên Cloud Database...');
    await client.query('BEGIN');
    await client.query(schemaSql);
    await client.query(seedSql);
    await importHanoiRealVenues(client);
    await client.query('COMMIT');

    const res = await client.query(
      'SELECT PostGIS_Version() AS postgis, (SELECT COUNT(*) FROM cyber_venues) AS venues, (SELECT COUNT(*) FROM game_catalog) AS games'
    );
    console.log('[Xcore DB] Khởi tạo thành công:', res.rows[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('[Xcore DB] Lỗi khởi tạo:', err);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

initCloudDatabase();
