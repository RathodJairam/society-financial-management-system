import { Router } from 'express';
import { checkAppHealth, checkDbHealth } from '../controllers/health.controller.js';

const router = Router();

router.get('/', checkAppHealth);
router.get('/db', checkDbHealth);

export default router;
