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

/**
 * Combined readiness check for backend + MySQL + optional FastAPI AI service.
 * Never exposes credentials or internal keys.
 */
export async function getReadinessHealth() {
  const dbHealth = await getDatabaseHealth();
  let aiStatus = 'unavailable';

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  try {
    const res = await fetch(`${config.aiServiceUrl}/health`, { signal: controller.signal });
    if (res.ok) {
      aiStatus = 'healthy';
    } else {
      aiStatus = `unhealthy (${res.status})`;
    }
  } catch {
    aiStatus = 'unavailable';
  } finally {
    clearTimeout(timer);
  }

  const ready = dbHealth.ok;
  return {
    statusCode: ready ? 200 : 503,
    payload: {
      success: ready,
      service: 'society-financial-backend',
      status: ready ? 'ready' : 'not_ready',
      dependencies: {
        database: dbHealth.ok ? 'connected' : 'disconnected',
        aiService: aiStatus,
      },
      timestamp: new Date().toISOString(),
    },
  };
}
