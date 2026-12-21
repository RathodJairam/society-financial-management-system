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
}

export const config = {
  port: Number(process.env.PORT) || 5001,
  nodeEnv: process.env.NODE_ENV || 'development',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  aiServiceUrl: process.env.AI_SERVICE_URL || 'http://localhost:8000',
  aiInternalApiKey: process.env.AI_INTERNAL_API_KEY || '',
  aiRequestTimeoutMs: Number(process.env.AI_REQUEST_TIMEOUT_MS) || 10000,
  db: {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'society_app',
    password: process.env.DB_PASSWORD || '',
    name: process.env.DB_NAME || 'society_financial_db',
  },
  jwt: {
    secret: process.env.JWT_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN || '1d',
  },
};
