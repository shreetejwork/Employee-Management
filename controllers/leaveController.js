import { LeaveModel } from '../models/leave.js';
import { countWorkingDays } from '../utils/payroll.js';
import pool from '../config/db.js';

export const leaveController = {
  async getAll(req, res) {
    try {
      const { search, status, leaveType } = req.query;
      const leaves = await LeaveModel.getAll({
        search,
        status,
        leaveType,
        employeeDbId: req.user.role === 'employee' ? req.user.employee_id : null,
      });
      return res.status(200).json({ success: true, data: leaves });
    } catch (error) {
      console.error('Error fetching leaves:', error);
      return res.status(500).json({ success: false, message: 'Failed to fetch leaves' });
    }
  },

  async getBalances(req, res) {
    const { employeeId } = req.params;
    if (req.user.role === 'employee' && employeeId !== req.user.employee_id) {
      return res.status(403).json({ success: false, message: 'You can only view your own leave balance' });
    }
    try {
      const balances = await LeaveModel.getBalancesByEmployeeId(employeeId);
      return res.status(200).json({ success: true, data: balances });
    } catch (error) {
      console.error('Error fetching leave balances:', error);
      return res.status(500).json({ success: false, message: 'Failed to fetch leave balances' });
    }
  },

  async create(req, res) {
    const leaveData = { ...req.body };
    leaveData.employee_id = req.user.employee_id;
    leaveData.status = 'Pending';
    let publishedHolidayRows = [];
    try {
      [publishedHolidayRows] = await pool.query(
        `SELECT DATE_FORMAT(holidayDate, '%Y-%m-%d') AS holidayDate
         FROM holidays
         WHERE isPublished = 1
           AND holidayDate IS NOT NULL
           AND holidayDate BETWEEN ? AND ?`,
        [leaveData.startDate, leaveData.endDate],
      );
    } catch (error) {
      console.error('Error fetching published holidays for leave calculation:', error);
      return res.status(500).json({ success: false, message: 'Failed to calculate leave days' });
    }
    leaveData.days = countWorkingDays(
      leaveData.startDate,
      leaveData.endDate,
      new Set(publishedHolidayRows.map((row) => row.holidayDate)),
    );
    
    if (
      !leaveData.employee_id ||
      !leaveData.leaveType ||
      !leaveData.startDate ||
      !leaveData.endDate ||
      !leaveData.reason ||
      leaveData.days <= 0
    ) {
      return res.status(400).json({ success: false, message: 'Missing required leave fields' });
    }

    try {
      const newLeave = await LeaveModel.create(leaveData);
      return res.status(201).json({ success: true, data: newLeave });
    } catch (error) {
      console.error('Error creating leave request:', error);
      return res.status(400).json({ success: false, message: error.message || 'Failed to create leave request' });
    }
  },

  async approve(req, res) {
    const { id } = req.params;
    try {
      await LeaveModel.approve(id);
      return res.status(200).json({ success: true, message: 'Leave approved successfully' });
    } catch (error) {
      console.error('Error approving leave:', error);
      return res.status(400).json({ success: false, message: error.message || 'Failed to approve leave' });
    }
  },

  async reject(req, res) {
    const { id } = req.params;
    const rejectionReason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';
    if (!rejectionReason) {
      return res.status(400).json({ success: false, message: 'A rejection reason is required' });
    }

    try {
      await LeaveModel.reject(id, rejectionReason);
      return res.status(200).json({ success: true, message: 'Leave request rejected' });
    } catch (error) {
      console.error('Error rejecting leave:', error);
      return res.status(400).json({ success: false, message: error.message || 'Failed to reject leave' });
    }
  }
};
