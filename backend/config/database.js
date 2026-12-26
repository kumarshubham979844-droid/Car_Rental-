const mysql = require('mysql2/promise');

const sslEnabled = String(process.env.DB_SSL || '').toLowerCase() === 'true';

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'smart_car_rental',
  ...(sslEnabled
    ? {
        ssl: {
          rejectUnauthorized: String(process.env.DB_SSL_REJECT_UNAUTHORIZED || 'true').toLowerCase() !== 'false'
        }
      }
    : {}),
  waitForConnections: true,
  connectionLimit: 12,
  queueLimit: 0,
  charset: 'utf8mb4',
  dateStrings: ['DATE'] // Keep DATE columns as 'YYYY-MM-DD' strings to avoid timezone shift bugs
});

async function testConnection() {
  const conn = await pool.getConnection();
  try {
    await conn.ping();
    console.log(`[DB] Connected to MySQL database "${process.env.DB_NAME || 'smart_car_rental'}"`);
  } finally {
    conn.release();
  }
}

module.exports = {
  pool,
  testConnection
};
