// Data tier access (PostgreSQL locally, Amazon RDS in AWS).
const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');
const logger = require('./logger');

const pool = new Pool({
  // Either a full DATABASE_URL or the standard PG* variables (PGHOST, PGUSER, ...)
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
  max: Number(process.env.DB_POOL_MAX || 10),
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

pool.on('error', (err) => logger.error({ err }, 'unexpected idle client error'));

async function migrate() {
  const dir = path.join(__dirname, '..', 'migrations');
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
  for (const file of files) {
    const sql = fs.readFileSync(path.join(dir, file), 'utf8');
    await pool.query(sql);
    logger.info({ migration: file }, 'migration applied');
  }
}

async function ping() {
  await pool.query('SELECT 1');
}

module.exports = { pool, migrate, ping };
