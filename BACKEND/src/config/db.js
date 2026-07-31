const { Pool } = require('pg');
require('dotenv').config();

const poolConfig = () => {
  if (process.env.DATABASE_URL) {
    return {
      connectionString: process.env.DATABASE_URL,
      ssl: { rejectUnauthorized: false },
      max: parseInt(process.env.DB_POOL_MAX || '10', 10),
      idleTimeoutMillis: parseInt(process.env.DB_IDLE_TIMEOUT_MS || '30000', 10),
    };
  }

  const useSsl =
    process.env.DB_SSL === 'true' || process.env.NODE_ENV === 'production';

  return {
    user: process.env.DB_USER || 'postgres',
    host: process.env.DB_HOST || 'localhost',
    database: process.env.DB_NAME || 'gotrike',
    password: process.env.DB_PASSWORD || 'password',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
    max: parseInt(process.env.DB_POOL_MAX || '10', 10),
    idleTimeoutMillis: parseInt(process.env.DB_IDLE_TIMEOUT_MS || '30000', 10),
  };
};

const pool = new Pool(poolConfig());

pool.on('error', (err) => {
  console.error('Unexpected error on idle client', err);
});

const getConnectionMode = () =>
  process.env.DATABASE_URL ? 'DATABASE_URL (pooled)' : 'DB_* (local)';

module.exports = pool;
module.exports.getConnectionMode = getConnectionMode;
