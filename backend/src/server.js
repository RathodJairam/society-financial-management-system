import { config, validateEnv } from './config/env.js';
import app from './app.js';
import { closeDbPool } from './config/db.js';
import { startSchedulers, stopSchedulers } from './services/scheduler.service.js';

try {
  validateEnv();
} catch (error) {
  console.error(`Startup configuration error: ${error.message}`);
  process.exit(1);
}

const server = app.listen(config.port, () => {
  console.log(`Backend server running on http://localhost:${config.port} (${config.nodeEnv})`);
  startSchedulers();
});

let isShuttingDown = false;

async function shutdown(signal) {
  if (isShuttingDown) return;
  isShuttingDown = true;

  console.log(`\nReceived ${signal}. Closing HTTP server and database pool...`);
  stopSchedulers();

  server.close(async (serverErr) => {
    if (serverErr) {
      console.error('Error closing HTTP server:', serverErr.message);
    }

    try {
      await closeDbPool();
      console.log('MySQL connection pool closed.');
      process.exit(serverErr ? 1 : 0);
    } catch (dbErr) {
      console.error('Error closing MySQL connection pool:', dbErr.message);
      process.exit(1);
    }
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
