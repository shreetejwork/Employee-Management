import express from 'express';
import { authMiddleware } from '../middleware/auth.js';
import { requireRole } from '../middleware/requireRole.js';
import { requireEmployeeReady } from '../middleware/requireEmployeeReady.js';
import { holidayController } from '../controllers/holidayController.js';

const router = express.Router();

router.use(authMiddleware);
router.use(requireRole('admin', 'employee'));
router.use(requireEmployeeReady);
router.get('/', holidayController.getAll);
router.post('/', requireRole('admin'), holidayController.create);
router.put('/:id', requireRole('admin'), holidayController.update);
router.post('/publish', requireRole('admin'), holidayController.publish);

export default router;
