import pool from '../config/db.js';
import bcrypt from 'bcryptjs';
import {
  formatEmployeeId,
  getEmployeeIdPrefix,
  getEmployeeIdSequence,
  getJoiningYear,
} from '../utils/employeeId.js';

async function acquireEmployeeIdLock(connection, department, joiningDate) {
  const lockName = `employee-sequence:${getEmployeeIdPrefix(department, joiningDate)}`;
  const [rows] = await connection.query('SELECT GET_LOCK(?, 10) AS acquired', [lockName]);
  if (rows[0]?.acquired !== 1) {
    throw new Error('Could not reserve the next employee ID. Please try again.');
  }
  return lockName;
}

async function releaseEmployeeIdLock(connection, lockName) {
  if (!lockName) return;
  const [rows] = await connection.query('SELECT RELEASE_LOCK(?) AS released', [lockName]);
  if (rows[0]?.released !== 1) {
    throw new Error('Could not release the employee ID sequence lock');
  }
}

export const EmployeeModel = {
  async getAll({ search, department, status, grade, organization }) {
    let query = 'SELECT * FROM employees WHERE 1=1';
    const params = [];

    if (search) {
      query += ` AND (fullName LIKE ? OR employeeId LIKE ? OR email LIKE ? OR department LIKE ?)`;
      const searchParam = `%${search}%`;
      params.push(searchParam, searchParam, searchParam, searchParam);
    }
    if (department) {
      query += ' AND department = ?';
      params.push(department);
    }
    if (status) {
      query += ' AND status = ?';
      params.push(status);
    }
    if (grade) {
      query += ' AND grade = ?';
      params.push(grade);
    }
    if (organization) {
      query += ' AND organization = ?';
      params.push(organization);
    }

    // Default sorting
    query += ' ORDER BY created_at DESC';

    const [rows] = await pool.query(query, params);
    
    // Parse numeric fields for compatibility with frontend expect
    return rows.map(emp => this.parseFields(emp));
  },

  async getById(id) {
    const [rows] = await pool.query('SELECT * FROM employees WHERE id = ?', [id]);
    if (!rows[0]) return null;
    return this.parseFields(rows[0]);
  },

  async getByEmployeeIdString(employeeId) {
    const [rows] = await pool.query('SELECT * FROM employees WHERE employeeId = ?', [employeeId]);
    if (!rows[0]) return null;
    return this.parseFields(rows[0]);
  },

  async getNextEmployeeId(department, joiningDate, executor = pool, excludeId = null) {
    const year = getJoiningYear(joiningDate);
    const prefix = getEmployeeIdPrefix(department, joiningDate);
    const params = [department, `${year}-01-01`, `${Number(year) + 1}-01-01`];
    let query = `
      SELECT employeeId FROM employees
      WHERE department = ? AND joiningDate >= ? AND joiningDate < ?
    `;
    if (excludeId) {
      query += ' AND id <> ?';
      params.push(excludeId);
    }

    const [rows] = await executor.query(query, params);
    let nextSequence = rows.reduce(
      (max, employee) => Math.max(
        max,
        getEmployeeIdSequence(employee.employeeId, department, joiningDate),
      ),
      0,
    ) + 1;
    const [users] = await executor.query(
      'SELECT username FROM users WHERE username LIKE ?',
      [`${prefix}%`],
    );
    const existingUsernames = new Set(users.map(({ username }) => username.toLowerCase()));
    let employeeId = formatEmployeeId(department, joiningDate, nextSequence);
    while (existingUsernames.has(employeeId.toLowerCase())) {
      nextSequence += 1;
      employeeId = formatEmployeeId(department, joiningDate, nextSequence);
    }
    return employeeId;
  },

  async create(employeeData) {
    const connection = await pool.getConnection();
    let lockName;
    let connectionDestroyed = false;

    try {
      await connection.beginTransaction();
      lockName = await acquireEmployeeIdLock(
        connection,
        employeeData.department,
        employeeData.joiningDate,
      );
      const employeeId = await this.getNextEmployeeId(
        employeeData.department,
        employeeData.joiningDate,
        connection,
      );
      
      const insertQuery = `
        INSERT INTO employees (
          id, employeeId, fullName, fatherName, motherName, gender, dateOfBirth, bloodGroup,
          mobile, email, currentAddress, permanentAddress, city, state, country, pinCode,
          department, designation, grade, joiningDate, employmentType, status, organization,
          annualCtc, medicalInsurance, employerPfDeduction, otherPerks, employeePfPercentage,
          basicPay, da, hra, fixedAllowance, medicalAllowance, conveyance, fba, otherAllowances,
          panNumber, aadharNumber, bankName, accountNumber, ifscCode,
          location, providentFundNumber, uan, esiIp,
          emergencyContactName, emergencyContactNumber, photo, remarks, profileComplete
        ) VALUES (
          ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
          ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
          ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
          ?, ?, ?, ?
        )
      `;

      const values = [
        employeeData.id,
        employeeId,
        employeeData.fullName,
        employeeData.fatherName || '',
        employeeData.motherName || '',
        employeeData.gender || '',
        employeeData.dateOfBirth || null,
        employeeData.bloodGroup,
        employeeData.mobile,
        employeeData.email || '',
        employeeData.currentAddress || '',
        employeeData.permanentAddress || '',
        employeeData.city || '',
        employeeData.state || '',
        employeeData.country || 'India',
        employeeData.pinCode || '',
        employeeData.department || '',
        employeeData.designation || '',
        employeeData.grade || '',
        employeeData.joiningDate,
        employeeData.employmentType,
        employeeData.status || 'Active',
        employeeData.organization || 'WinRender Systems',
        employeeData.annualCtc == null ? null : Number(employeeData.annualCtc),
        Number(employeeData.medicalInsurance) || 0.00,
        Number(employeeData.employerPfDeduction) || 0.00,
        Number(employeeData.otherPerks) || 0.00,
        employeeData.employeePfPercentage == null
          ? null
          : Number(employeeData.employeePfPercentage),
        Number(employeeData.basicPay) || 0.00,
        Number(employeeData.da) || 0.00,
        Number(employeeData.hra) || 0.00,
        Number(employeeData.fixedAllowance) || 0.00,
        Number(employeeData.medicalAllowance) || 0.00,
        Number(employeeData.conveyance) || 0.00,
        Number(employeeData.fba) || 0.00,
        Number(employeeData.otherAllowances) || 0.00,
        employeeData.panNumber || '',
        employeeData.aadharNumber || '',
        employeeData.bankName || '',
        employeeData.accountNumber || '',
        employeeData.ifscCode || '',
        employeeData.location || employeeData.city || '',
        employeeData.providentFundNumber || '',
        employeeData.uan || '',
        employeeData.esiIp || '',
        employeeData.emergencyContactName || '',
        employeeData.emergencyContactNumber || '',
        employeeData.photo || null,
        employeeData.remarks || null,
        employeeData.profileComplete === false ? 0 : 1
      ];

      await connection.query(insertQuery, values);

      const passwordHash = await bcrypt.hash(employeeData.mobile, 10);
      await connection.query(
        `INSERT INTO users (username, password, role, name, employee_id, must_change_password)
         VALUES (?, ?, 'employee', ?, ?, 1)`,
        [employeeId, passwordHash, employeeData.fullName, employeeData.id],
      );

      // Seed Default Leave Balances (Total 25 days across standard leave types)
      const leaveBalances = [
        { leave_type: 'Casual', allowed: 10.00, remaining: 10.00 },
        { leave_type: 'Paid', allowed: 10.00, remaining: 10.00 },
        { leave_type: 'Sick', allowed: 5.00, remaining: 5.00 },
        { leave_type: 'Emergency', allowed: 0.00, remaining: 0.00 },
        { leave_type: 'Unpaid', allowed: 999.00, remaining: 999.00 } // Unpaid has unlimited pool
      ];

      for (const bal of leaveBalances) {
        await connection.query(
          'INSERT INTO leave_balances (employee_id, leave_type, allowed, used, remaining) VALUES (?, ?, ?, ?, ?)',
          [employeeData.id, bal.leave_type, bal.allowed, 0.00, bal.remaining]
        );
      }

      await connection.commit();
      return { ...employeeData, employeeId };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      try {
        await releaseEmployeeIdLock(connection, lockName);
      } catch (error) {
        connection.destroy();
        connectionDestroyed = true;
        console.error('Failed to release employee ID sequence lock:', error);
      }
      if (!connectionDestroyed) {
        connection.release();
      }
    }
  },

  async update(id, employeeData) {
    const connection = await pool.getConnection();
    let lockName;
    let connectionDestroyed = false;

    try {
      await connection.beginTransaction();
      const [currentRows] = await connection.query(
        'SELECT employeeId, department, joiningDate FROM employees WHERE id = ? FOR UPDATE',
        [id],
      );
      const currentEmployee = currentRows[0];
      if (!currentEmployee) {
        await connection.commit();
        return false;
      }

      let employeeId = currentEmployee.employeeId;
      const departmentChanged = currentEmployee.department !== employeeData.department;
      const joiningYearChanged =
        getJoiningYear(currentEmployee.joiningDate) !== getJoiningYear(employeeData.joiningDate);
      if (departmentChanged || joiningYearChanged) {
        lockName = await acquireEmployeeIdLock(
          connection,
          employeeData.department,
          employeeData.joiningDate,
        );
        employeeId = await this.getNextEmployeeId(
          employeeData.department,
          employeeData.joiningDate,
          connection,
          id,
        );
        const [usernameConflicts] = await connection.query(
          'SELECT id FROM users WHERE username = ? AND (employee_id IS NULL OR employee_id <> ?)',
          [employeeId, id],
        );
        if (usernameConflicts.length) {
          throw new Error('The generated employee ID is already used as a login username');
        }
        await connection.query(
          'UPDATE users SET username = ? WHERE employee_id = ?',
          [employeeId, id],
        );
      }

      const updateQuery = `
        UPDATE employees SET
          employeeId = ?, fullName = ?, fatherName = ?, motherName = ?, gender = ?, dateOfBirth = ?, bloodGroup = ?,
          mobile = ?, email = ?, currentAddress = ?, permanentAddress = ?, city = ?, state = ?, country = ?, pinCode = ?,
          department = ?, designation = ?, grade = ?, joiningDate = ?, employmentType = ?, status = ?, organization = ?,
          annualCtc = ?, medicalInsurance = ?, employerPfDeduction = ?, otherPerks = ?, employeePfPercentage = ?,
          basicPay = ?, da = ?, hra = ?, fixedAllowance = ?, medicalAllowance = ?, conveyance = ?, fba = ?, otherAllowances = ?,
          panNumber = ?, aadharNumber = ?, bankName = ?, accountNumber = ?, ifscCode = ?,
          location = ?, providentFundNumber = ?, uan = ?, esiIp = ?,
          emergencyContactName = ?, emergencyContactNumber = ?, photo = ?, remarks = ?,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `;

      const values = [
        employeeId,
        employeeData.fullName,
        employeeData.fatherName,
        employeeData.motherName,
        employeeData.gender,
        employeeData.dateOfBirth,
        employeeData.bloodGroup,
        employeeData.mobile,
        employeeData.email,
        employeeData.currentAddress,
        employeeData.permanentAddress,
        employeeData.city,
        employeeData.state,
        employeeData.country,
        employeeData.pinCode,
        employeeData.department,
        employeeData.designation,
        employeeData.grade,
        employeeData.joiningDate,
        employeeData.employmentType,
        employeeData.status,
        employeeData.organization || 'WinRender Systems',
        employeeData.annualCtc == null ? null : Number(employeeData.annualCtc),
        Number(employeeData.medicalInsurance) || 0.00,
        Number(employeeData.employerPfDeduction) || 0.00,
        Number(employeeData.otherPerks) || 0.00,
        employeeData.employeePfPercentage == null
          ? null
          : Number(employeeData.employeePfPercentage),
        Number(employeeData.basicPay) || 0.00,
        Number(employeeData.da) || 0.00,
        Number(employeeData.hra) || 0.00,
        Number(employeeData.fixedAllowance) || 0.00,
        Number(employeeData.medicalAllowance) || 0.00,
        Number(employeeData.conveyance) || 0.00,
        Number(employeeData.fba) || 0.00,
        Number(employeeData.otherAllowances) || 0.00,
        employeeData.panNumber,
        employeeData.aadharNumber,
        employeeData.bankName,
        employeeData.accountNumber,
        employeeData.ifscCode,
        employeeData.location || employeeData.city || '',
        employeeData.providentFundNumber || '',
        employeeData.uan || '',
        employeeData.esiIp || '',
        employeeData.emergencyContactName,
        employeeData.emergencyContactNumber,
        employeeData.photo || null,
        employeeData.remarks || null,
        id
      ];

      const [result] = await connection.query(updateQuery, values);
      await connection.commit();
      return result.affectedRows > 0;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      try {
        await releaseEmployeeIdLock(connection, lockName);
      } catch (error) {
        connection.destroy();
        connectionDestroyed = true;
        console.error('Failed to release employee ID sequence lock:', error);
      }
      if (!connectionDestroyed) {
        connection.release();
      }
    }
  },

  async updateSelfProfile(id, profileData) {
    const allowedFields = [
      'fatherName', 'motherName', 'gender', 'dateOfBirth', 'bloodGroup',
      'mobile', 'email', 'currentAddress', 'permanentAddress', 'city', 'state',
      'country', 'pinCode', 'panNumber', 'aadharNumber', 'bankName',
      'accountNumber', 'ifscCode', 'emergencyContactName',
      'emergencyContactNumber', 'photo', 'remarks',
    ];
    const fields = allowedFields.filter((field) => Object.hasOwn(profileData, field));
    const updates = fields.map((field) => `${field} = ?`);
    const values = fields.map((field) => profileData[field]);
    updates.push('profileComplete = 1', 'updated_at = CURRENT_TIMESTAMP');
    const [result] = await pool.query(
      `UPDATE employees SET ${updates.join(', ')} WHERE id = ?`,
      [...values, id],
    );
    return result.affectedRows > 0;
  },

  async delete(id) {
    const connection = await pool.getConnection();
    await connection.beginTransaction();
    try {
      await connection.query('DELETE FROM users WHERE employee_id = ?', [id]);
      const [result] = await connection.query('DELETE FROM employees WHERE id = ?', [id]);
      await connection.commit();
      return result.affectedRows > 0;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  },

  parseFields(emp) {
    return {
      ...emp,
      createdAt: emp.created_at,
      updatedAt: emp.updated_at,
      annualCtc: emp.annualCtc == null ? null : Number(emp.annualCtc),
      medicalInsurance: Number(emp.medicalInsurance),
      employerPfDeduction: Number(emp.employerPfDeduction),
      otherPerks: Number(emp.otherPerks),
      employeePfPercentage: emp.employeePfPercentage == null
        ? null
        : Number(emp.employeePfPercentage),
      basicPay: Number(emp.basicPay),
      da: Number(emp.da),
      hra: Number(emp.hra),
      fixedAllowance: Number(emp.fixedAllowance),
      medicalAllowance: Number(emp.medicalAllowance),
      conveyance: Number(emp.conveyance),
      fba: Number(emp.fba),
      otherAllowances: Number(emp.otherAllowances),
    };
  }
};
