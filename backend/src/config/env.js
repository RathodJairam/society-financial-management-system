import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const envPath = path.resolve(__dirname, '../../.env');

// Load backend/.env regardless of current working directory
dotenv.config({ path: envPath });

const REQUIRED_ENV_VARS = [
  'DB_HOST',
  'DB_PORT',
  'DB_USER',
  'DB_PASSWORD',
  'DB_NAME',
  'JWT_SECRET',
];

/**
 * Validates that required environment variables are present and non-empty.
 * Never logs secret values.
 */
export function validateEnv() {
  const missing = REQUIRED_ENV_VARS.filter((key) => {
    const val = process.env[key];
    return val === undefined || String(val).trim() === '';
  });

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variable(s): ${missing.join(', ')}. ` +
      `Ensure backend/.env exists (copy from backend/.env.example) and defines these variables.`
    );
  }

  if (process.env.NODE_ENV === 'production' && String(process.env.JWT_SECRET).length < 32) {
    throw new Error('JWT_SECRET must be at least 32 characters long in production.');
  }
}

export const config = {
  port: Number(process.env.PORT) || 5001,
  nodeEnv: process.env.NODE_ENV || 'development',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  corsOrigins: (process.env.CORS_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  aiServiceUrl: process.env.AI_SERVICE_URL || 'http://localhost:8000',
  aiInternalApiKey: process.env.AI_INTERNAL_API_KEY || '',
  aiRequestTimeoutMs: Number(process.env.AI_REQUEST_TIMEOUT_MS) || 10000,
  db: {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'society_app',
    password: process.env.DB_PASSWORD || '',
    name: process.env.DB_NAME || 'society_financial_db',
    ssl: String(process.env.DB_SSL).toLowerCase() === 'true',
    sslRejectUnauthorized: String(process.env.DB_SSL_REJECT_UNAUTHORIZED).toLowerCase() !== 'false',
    connectTimeoutMs: Math.max(1000, Number(process.env.DB_CONNECT_TIMEOUT_MS) || 10000),
  },
  jwt: {
    secret: process.env.JWT_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN || '1d',
  },
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT) || 587,
    secure: String(process.env.SMTP_SECURE).toLowerCase() === 'true',
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.SMTP_FROM || process.env.SMTP_USER || 'no-reply@society-finance.local',
    retryIntervalMinutes: Math.max(1, Number(process.env.EMAIL_RETRY_INTERVAL_MINUTES) || 15),
    maxRetries: Math.max(1, Number(process.env.EMAIL_MAX_RETRIES) || 3),
  },
  documents: {
    maxFileSizeBytes: Math.max(1024, Number(process.env.DOCUMENT_MAX_BYTES) || 5 * 1024 * 1024),
    storageDir: path.resolve(__dirname, '../../storage/documents'),
  },
};
