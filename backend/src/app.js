import crypto from 'node:crypto';
import cors from 'cors';
import express from 'express';
import { config } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { securityHeaders } from './middleware/security.middleware.js';
import apiRoutes from './routes/index.js';

const app = express();

// Trust the first reverse proxy (Render/Railway/Nginx) in production for accurate client IP & rate limiting
if (config.nodeEnv === 'production') {
  app.set('trust proxy', 1);
}

// Core security & request-parsing middleware
app.disable('x-powered-by');
app.use((req, res, next) => {
  const incomingId = req.headers['x-request-id'];
  const requestId = typeof incomingId === 'string' && incomingId.trim() ? incomingId.trim().slice(0, 64) : crypto.randomUUID();
  req.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);
  next();
});
app.use(securityHeaders);
app.use(
  cors({
    origin(origin, callback) {
      // Allow non-browser/server-to-server requests (curl, health checks) or approved origins
      if (!origin || config.corsOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Origin not allowed by CORS'));
    },
  })
);
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true, limit: '100kb' }));

// Modular API routes
app.use('/api', apiRoutes);

// Error handling
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
