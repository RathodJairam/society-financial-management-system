import { Router } from 'express';
import activityRoutes from './activity.routes.js';
import announcementRoutes from './announcement.routes.js';
import authRoutes from './auth.routes.js';
import budgetRoutes from './budget.routes.js';
import dashboardRoutes from './dashboard.routes.js';
import documentRoutes from './document.routes.js';
import expenseRoutes from './expense.routes.js';
import familyRoutes from './family.routes.js';
import flatRoutes from './flat.routes.js';
import healthRoutes from './health.routes.js';
import intelligenceRoutes from './intelligence.routes.js';
import maintenanceRoutes from './maintenance.routes.js';
import notificationRoutes from './notification.routes.js';
import predictionRoutes from './prediction.routes.js';
import reportRoutes from './report.routes.js';
import userRoutes from './user.routes.js';

const router = Router();

router.use('/activities', activityRoutes);
router.use('/announcements', announcementRoutes);
router.use('/auth', authRoutes);
router.use('/budgets', budgetRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/documents', documentRoutes);
router.use('/expenses', expenseRoutes);
router.use('/families', familyRoutes);
router.use('/flats', flatRoutes);
router.use('/health', healthRoutes);
router.use('/intelligence', intelligenceRoutes);
router.use('/maintenance', maintenanceRoutes);
router.use('/notifications', notificationRoutes);
router.use('/predictions', predictionRoutes);
router.use('/reports', reportRoutes);
router.use('/users', userRoutes);

export default router;
