import pool from '../config/db.js';

export const requireEmployeeReady = async (req, res, next) => {
  if (req.user?.role !== 'employee') return next();
  try {
    const [rows] = await pool.query(
      `SELECT e.profileComplete, e.status, u.must_change_password
       FROM employees e JOIN users u ON u.employee_id = e.id
       WHERE e.id = ? AND u.id = ?`,
      [req.user.employee_id, req.user.id],
    );
    if (!rows[0]) {
      return res.status(403).json({ success: false, message: 'Employee account is unavailable' });
    }
    if (rows[0].status !== 'Active') {
      return res.status(403).json({ success: false, message: 'This employee account is inactive' });
    }
    if (!rows[0].profileComplete || rows[0].must_change_password) {
      return res.status(403).json({
        success: false,
        message: 'Complete your employee profile and change your temporary password before continuing',
      });
    }
    return next();
  } catch (error) {
    return next(error);
  }
};
