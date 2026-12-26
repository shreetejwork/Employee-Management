import express from 'express';
import { salaryController } from '../controllers/salaryController.js';
import { authMiddleware } from '../middleware/auth.js';
import { requireEmployeeReady } from '../middleware/requireEmployeeReady.js';
import { requireRole } from '../middleware/requireRole.js';

const router = express.Router();

router.use(authMiddleware);
router.use(requireRole('admin', 'employee'));
router.use(requireEmployeeReady);

router.get('/monthly', requireRole('admin'), salaryController.getMonthlyPayroll);
router.post('/monthly/generate', requireRole('admin'), salaryController.generateMonthly);
router.post('/monthly/publish', requireRole('admin'), salaryController.publishMonthlySlip);
router.post('/monthly/bonus', requireRole('admin'), salaryController.updateMonthlyBonus);
router.get('/company-trend', requireRole('admin'), salaryController.getCompanySalaryTrend);
router.get('/my-trend', requireRole('employee'), salaryController.getMySalaryTrend);
router.get('/trend/:employeeId', requireRole('admin'), salaryController.getEmployeeSalaryTrend);
router.get('/my-slip', requireRole('employee'), salaryController.getEmployeeSlip);
router.get('/history', salaryController.getHistory);
router.get('/prefill', requireRole('admin'), salaryController.prefill);
router.post('/generate', salaryController.generate);
router.post('/send-email', requireRole('admin'), salaryController.sendEmail);

export default router;
