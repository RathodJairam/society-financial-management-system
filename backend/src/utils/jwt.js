import jwt from 'jsonwebtoken';
import { config } from '../config/env.js';

/**
 * Signs a JWT access token using the configured secret and expiration.
 */
export function signAccessToken(payload) {
  return jwt.sign(payload, config.jwt.secret, {
    algorithm: 'HS256',
    expiresIn: config.jwt.expiresIn,
  });
}

/**
 * Verifies a JWT access token and returns its decoded payload.
 */
export function verifyAccessToken(token) {
  return jwt.verify(token, config.jwt.secret, {
    algorithms: ['HS256'],
  });
}
