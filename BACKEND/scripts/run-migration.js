require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

const pool = new Pool({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  password: process.env.DB_PASSWORD,
  port: parseInt(process.env.DB_PORT || '5432', 10),
});

const sqlPath = path.join(__dirname, '../../DB/migrations/001_ride_requests.sql');

pool
  .query(fs.readFileSync(sqlPath, 'utf8'))
  .then(() => pool.query("SELECT to_regclass('public.ride_requests') AS tbl"))
  .then((res) => {
    console.log('Migration applied. ride_requests:', res.rows[0].tbl);
    process.exit(0);
  })
  .catch((err) => {
    console.error('Migration failed:', err.message);
    process.exit(1);
  })
  .finally(() => pool.end());
