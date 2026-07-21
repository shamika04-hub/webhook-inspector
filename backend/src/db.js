const { Pool } = require('pg');

const pool = new Pool({
  host: process.env.PGHOST || 'localhost',
  port: process.env.PGPORT || 5432,
  user: process.env.PGUSER || 'postgres',
  password: process.env.PGPASSWORD || 'postgres',
  database: process.env.PGDATABASE || 'webhook_inspector',
  max: 10,
  idleTimeoutMillis: 30000,
});

pool.on('error', (err) => {
  // Idle client errors shouldn't crash the whole process
  console.error('Unexpected PostgreSQL client error', err);
});

async function query(text, params) {
  return pool.query(text, params);
}

module.exports = { pool, query };
