import { Router } from 'express';
import { checkAppHealth, checkDbHealth, checkReadiness } from '../controllers/health.controller.js';

const router = Router();

router.get('/', checkAppHealth);
router.get('/db', checkDbHealth);
router.get('/ready', checkReadiness);

export default router;
