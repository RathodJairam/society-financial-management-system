import mysql from 'mysql2/promise';
import { config } from './env.js';

/**
 * Reusable MySQL connection pool using mysql2 promise API.
 */
const pool = mysql.createPool({
  host: config.db.host,
  port: config.db.port,
  user: config.db.user,
  password: config.db.password,
  database: config.db.name,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  enableKeepAlive: true,
  keepAliveInitialDelay: 0,
  connectTimeout: config.db.connectTimeoutMs,
  // Allow RSA public key retrieval for caching_sha2_password in local development only
  allowPublicKeyRetrieval: config.nodeEnv === 'development',
  ...(config.db.ssl
    ? {
        ssl: {
          rejectUnauthorized: config.db.sslRejectUnauthorized,
        },
      }
    : {}),
});

/**
 * Executes a lightweight query to verify database connectivity.
 */
export async function checkDbConnection() {
  const [rows] = await pool.query('SELECT 1 AS ok');
  return rows;
}

/**
 * Gracefully closes all connections in the MySQL pool.
 */
export async function closeDbPool() {
  await pool.end();
}

export default pool;
