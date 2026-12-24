import express from 'express';
import { dashboardController } from '../controllers/dashboardController.js';
import { authMiddleware } from '../middleware/auth.js';
import { requireRole } from '../middleware/requireRole.js';

const router = express.Router();

router.use(authMiddleware);
router.use(requireRole('admin'));

router.get('/stats', dashboardController.getStats);

export default router;
