import { Router } from 'express';
import { getMe, login } from '../controllers/auth.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { validateLogin } from '../validators/auth.validator.js';

const router = Router();

router.post('/login', validateLogin, login);
router.get('/me', authenticate, getMe);

export default router;
