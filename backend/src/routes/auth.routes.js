import { Router } from 'express';
import { getMe, login } from '../controllers/auth.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { createRateLimiter } from '../middleware/security.middleware.js';
import { validateLogin } from '../validators/auth.validator.js';

const router = Router();

const loginRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: 'Too many login attempts. Please wait 15 minutes and try again.',
});

router.post('/login', loginRateLimiter, validateLogin, login);
router.get('/me', authenticate, getMe);

export default router;
