import { config } from '../config/env.js';
import { pingDatabase } from '../models/health.model.js';

/**
 * Returns application health metadata.
 */
export function getAppHealth() {
  return {
    service: 'society-financial-backend',
    status: 'healthy',
    environment: config.nodeEnv,
    timestamp: new Date().toISOString(),
  };
}

/**
 * Verifies database connectivity and returns database health metadata.
 */
export async function getDatabaseHealth() {
  try {
    await pingDatabase();
    return {
      ok: true,
      statusCode: 200,
      payload: {
        success: true,
        service: 'society-financial-backend',
        database: config.db.name,
        status: 'connected',
        timestamp: new Date().toISOString(),
      },
    };
  } catch (error) {
    return {
      ok: false,
      statusCode: 503,
      payload: {
        success: false,
        service: 'society-financial-backend',
        database: config.db.name,
        status: 'disconnected',
        message: error.message || 'Database connection failed',
        timestamp: new Date().toISOString(),
      },
    };
  }
}
