import { config, validateEnv } from './config/env.js';
import app from './app.js';
import { checkDbConnection, closeDbPool } from './config/db.js';
import { startSchedulers, stopSchedulers } from './services/scheduler.service.js';

try {
  validateEnv();
} catch (error) {
  console.error(`Startup configuration error: ${error.message}`);
  process.exit(1);
}

const server = app.listen(config.port, async () => {
  console.log(`Backend server running on http://localhost:${config.port} (${config.nodeEnv})`);
  try {
    await checkDbConnection();
    console.log(`MySQL connected (${config.db.name} at ${config.db.host}:${config.db.port})`);
  } catch (dbErr) {
    console.error(`Startup MySQL check failed (${config.db.name}): ${dbErr.message}`);
  }
  startSchedulers();
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(
      `Startup error: Port ${config.port} is already in use. Stop the existing process or set a different PORT in backend/.env.`
    );
  } else {
    console.error(`Server startup error: ${err.message}`);
  }
  process.exit(1);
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
process.on('unhandledRejection', (reason) => {
  const msg = reason instanceof Error ? reason.message : String(reason);
  console.error(`Unhandled promise rejection: ${msg}`);
});
process.on('uncaughtException', (err) => {
  console.error(`Uncaught exception: ${err.message}`);
  shutdown('uncaughtException');
});
