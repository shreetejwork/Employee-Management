import express from 'express';
import { leaveController } from '../controllers/leaveController.js';
import { authMiddleware } from '../middleware/auth.js';
import { requireEmployeeReady } from '../middleware/requireEmployeeReady.js';
import { requireRole } from '../middleware/requireRole.js';

const router = express.Router();

router.use(authMiddleware);
router.use(requireRole('admin', 'employee'));
router.use(requireEmployeeReady);

router.get('/', leaveController.getAll);
router.get('/balances/:employeeId', leaveController.getBalances);
router.post('/', requireRole('employee'), leaveController.create);
router.put('/:id/approve', requireRole('admin'), leaveController.approve);
router.put('/:id/reject', requireRole('admin'), leaveController.reject);

export default router;
