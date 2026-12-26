import pool from '../config/db.js';
import { countWorkingDays, getMonthlyWorkCalendar } from '../utils/payroll.js';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const dateKey = (value) => {
  if (value instanceof Date) {
    return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;
  }
  return String(value).slice(0, 10);
};

export const SalaryModel = {
  async getHistory({ employeeDbId, publishedOnly = false } = {}) {
    if (publishedOnly && !employeeDbId) return [];

    let query = `
      SELECT ss.*, emp.fullName as employeeName, emp.department, emp.employeeId, emp.designation, emp.grade
      FROM salary_slips ss
      JOIN employees emp ON ss.employee_id = emp.id
    `;
    const params = [];
    const conditions = [];
    if (employeeDbId) {
      conditions.push('ss.employee_id = ?');
      params.push(employeeDbId);
    }
    if (publishedOnly) conditions.push('ss.isPublished = 1');
    if (conditions.length) query += ` WHERE ${conditions.join(' AND ')}`;
    query += ' ORDER BY ss.generatedAt DESC';
    const [rows] = await pool.query(query, params);
    return rows.map((r) => ({
      ...this.parseFields(r),
      salaryMonthName: MONTHS[r.salaryMonth],
    }));
  },

  async getByPeriod(employeeDbId, month, year, { publishedOnly = false } = {}) {
    const [rows] = await pool.query(
      `SELECT ss.*, emp.fullName as employeeName, emp.department, emp.employeeId, emp.designation, emp.grade
       FROM salary_slips ss JOIN employees emp ON ss.employee_id = emp.id
       WHERE ss.employee_id = ? AND ss.salaryMonth = ? AND ss.salaryYear = ?
         AND (? = 0 OR ss.isPublished = 1)`,
      [employeeDbId, month, year, publishedOnly ? 1 : 0],
    );
    if (!rows[0]) return null;
    return {
      ...this.parseFields(rows[0]),
      salaryMonthName: MONTHS[rows[0].salaryMonth],
    };
  },

  async publishByPeriod(employeeDbId, month, year) {
    await pool.query(
      `UPDATE salary_slips SET isPublished = 1
       WHERE employee_id = ? AND salaryMonth = ? AND salaryYear = ?`,
      [employeeDbId, month, year],
    );
    return this.getByPeriod(employeeDbId, month, year);
  },

  async updateMonthlyBonus(employeeDbId, month, year, bonus) {
    await pool.query(
      `UPDATE salary_slips
       SET monthlyBonus = ?, finalPay = netSalary + ? + adjAmount, isPublished = 0
       WHERE employee_id = ? AND salaryMonth = ? AND salaryYear = ?`,
      [bonus, bonus, employeeDbId, month, year],
    );
    return this.getByPeriod(employeeDbId, month, year);
  },

  async getByMonth(month, year) {
    const [rows] = await pool.query(
      `SELECT ss.*, emp.fullName as employeeName, emp.department, emp.employeeId, emp.designation, emp.grade
       FROM salary_slips ss JOIN employees emp ON ss.employee_id = emp.id
       WHERE ss.salaryMonth = ? AND ss.salaryYear = ?`,
      [month, year],
    );
    return rows.map((row) => ({
      ...this.parseFields(row),
      salaryMonthName: MONTHS[row.salaryMonth],
    }));
  },

  async getSalaryTrend({
    employeeDbId,
    startYear,
    startMonth,
    endYear,
    endMonth,
    publishedOnly = false,
  }) {
    const conditions = [
      'employee_id = ?',
      '(salaryYear > ? OR (salaryYear = ? AND salaryMonth >= ?))',
      '(salaryYear < ? OR (salaryYear = ? AND salaryMonth <= ?))',
    ];
    const params = [
      employeeDbId,
      startYear,
      startYear,
      startMonth,
      endYear,
      endYear,
      endMonth,
    ];
    if (publishedOnly) conditions.push('isPublished = 1');

    const [rows] = await pool.query(
      `SELECT salaryMonth, salaryYear, finalPay
       FROM salary_slips
       WHERE ${conditions.join(' AND ')}
       ORDER BY salaryYear, salaryMonth`,
      params,
    );
    return rows.map((row) => ({
      salaryMonth: Number(row.salaryMonth),
      salaryMonthName: MONTHS[Number(row.salaryMonth)],
      salaryYear: Number(row.salaryYear),
      finalPay: Number(row.finalPay),
    }));
  },

  async getCompanySalaryTrend({
    startYear,
    startMonth,
    endDate,
    endYear,
    endMonth,
    department,
  }) {
    const conditions = [
      '(ss.salaryYear > ? OR (ss.salaryYear = ? AND ss.salaryMonth >= ?))',
      '(ss.salaryYear < ? OR (ss.salaryYear = ? AND ss.salaryMonth <= ?))',
    ];
    const params = [
      startYear,
      startYear,
      startMonth,
      endYear,
      endYear,
      endMonth,
    ];
    if (department) {
      conditions.push('emp.department = ?');
      params.push(department);
    }

    const [rows] = await pool.query(
      `SELECT ss.salaryMonth, ss.salaryYear, SUM(ss.finalPay) AS finalPay,
              COUNT(DISTINCT ss.employee_id) AS employeeCount
       FROM salary_slips ss
       JOIN employees emp ON emp.id = ss.employee_id
       WHERE ${conditions.join(' AND ')}
       GROUP BY ss.salaryYear, ss.salaryMonth
       ORDER BY ss.salaryYear, ss.salaryMonth`,
      params,
    );

    const employeeConditions = ['status = ?', 'joiningDate <= ?'];
    const employeeParams = ['Active', endDate];
    if (department) {
      employeeConditions.push('department = ?');
      employeeParams.push(department);
    }
    const [employeeBenefitRows] = await pool.query(
      `SELECT YEAR(joiningDate) AS joiningYear, MONTH(joiningDate) - 1 AS joiningMonth,
              SUM(COALESCE(medicalInsurance, 0)) AS medicalInsurance,
              SUM(COALESCE(employerPfDeduction, 0)) AS employerPfDeduction,
              SUM(COALESCE(otherPerks, 0)) AS otherPerks,
              COUNT(*) AS employeeCount
       FROM employees
       WHERE ${employeeConditions.join(' AND ')}
       GROUP BY YEAR(joiningDate), MONTH(joiningDate)
       ORDER BY joiningYear, joiningMonth`,
      employeeParams,
    );

    const salaryByMonth = new Map(rows.map((row) => [
      `${row.salaryYear}-${row.salaryMonth}`,
      row,
    ]));
    const benefitsByJoiningMonth = new Map(employeeBenefitRows.map((row) => [
      `${row.joiningYear}-${Number(row.joiningMonth)}`,
      row,
    ]));
    const benefits = {
      medicalInsurance: 0,
      employerPfDeduction: 0,
      otherPerks: 0,
      employeeCount: 0,
    };
    for (const row of employeeBenefitRows) {
      const joiningYear = Number(row.joiningYear);
      const joiningMonth = Number(row.joiningMonth);
      if (
        joiningYear < startYear ||
        (joiningYear === startYear && joiningMonth < startMonth)
      ) {
        benefits.medicalInsurance += Number(row.medicalInsurance);
        benefits.employerPfDeduction += Number(row.employerPfDeduction);
        benefits.otherPerks += Number(row.otherPerks);
        benefits.employeeCount += Number(row.employeeCount);
      }
    }
    const result = [];
    const monthlyBenefitSpend = (annualAmount) =>
      Math.round((annualAmount / 12 + Number.EPSILON) * 100) / 100;

    for (let year = startYear, month = startMonth; year < endYear || (year === endYear && month <= endMonth);) {
      const key = `${year}-${month}`;
      const newJoiners = benefitsByJoiningMonth.get(key);
      if (newJoiners) {
        benefits.medicalInsurance += Number(newJoiners.medicalInsurance);
        benefits.employerPfDeduction += Number(newJoiners.employerPfDeduction);
        benefits.otherPerks += Number(newJoiners.otherPerks);
        benefits.employeeCount += Number(newJoiners.employeeCount);
      }

      const salary = salaryByMonth.get(key);
      result.push({
        salaryMonth: month,
        salaryMonthName: MONTHS[month],
        salaryYear: year,
        finalPay: salary ? Number(salary.finalPay) : null,
        employeeCount: salary ? Number(salary.employeeCount) : null,
        medicalInsuranceSpend: monthlyBenefitSpend(benefits.medicalInsurance),
        employerPfDeductionSpend: monthlyBenefitSpend(benefits.employerPfDeduction),
        otherPerksSpend: monthlyBenefitSpend(benefits.otherPerks),
        benefitEmployeeCount: benefits.employeeCount,
      });

      month += 1;
      if (month > 11) {
        year += 1;
        month = 0;
      }
    }
    return result;
  },

  async getNextSlipId() {
    const [rows] = await pool.query('SELECT slipId FROM salary_slips');
    let maxNum = 0;
    rows.forEach((slip) => {
      const match = slip.slipId?.match(/SLP(\d+)/);
      if (match) {
        maxNum = Math.max(maxNum, parseInt(match[1], 10));
      }
    });
    const nextNum = maxNum + 1;
    return `SLP${String(nextNum).padStart(4, '0')}`;
  },

  async prefillData({ employeeId, month, year, joiningDate }) {
    // month is 0-indexed (0 = Jan, 11 = Dec)
    const monthIndex = parseInt(month, 10);
    const yr = parseInt(year, 10);

    const { totalDays, sundays, workingDays } = getMonthlyWorkCalendar(monthIndex, yr);

    // Fetch approved leaves overlapping with this month
    const query = `
      SELECT startDate, endDate, leaveType, days
      FROM leave_requests
      WHERE employee_id = ? AND status = 'Approved'
        AND startDate <= ? AND endDate >= ?
    `;
    const monthStartStr = `${yr}-${String(monthIndex + 1).padStart(2, '0')}-01`;
    const monthEndStr = `${yr}-${String(monthIndex + 1).padStart(2, '0')}-${String(totalDays).padStart(2, '0')}`;
    const periodStart = joiningDate && dateKey(joiningDate) > monthStartStr
      ? dateKey(joiningDate)
      : monthStartStr;
    const eligibleWorkingDays = countWorkingDays(periodStart, monthEndStr);
    
    const [leaves] = await pool.query(query, [employeeId, monthEndStr, periodStart]);

    let casualLeave = 0;
    let earnedLeave = 0;
    let sickLeave = 0;
    let unpaidLeave = 0;
    let cOffTaken = 0;

    leaves.forEach(leave => {
      const leaveStart = dateKey(leave.startDate);
      const leaveEnd = dateKey(leave.endDate);
      const overlapStart = leaveStart > periodStart ? leaveStart : periodStart;
      const overlapEnd = leaveEnd < monthEndStr ? leaveEnd : monthEndStr;
      const overlapDays = countWorkingDays(overlapStart, overlapEnd);
      if (overlapDays > 0) {
        if (leave.leaveType === 'Casual') {
          casualLeave += overlapDays;
        } else if (leave.leaveType === 'Paid') {
          earnedLeave += overlapDays;
        } else if (leave.leaveType === 'Sick') {
          sickLeave += overlapDays;
        } else if (leave.leaveType === 'Unpaid') {
          unpaidLeave += overlapDays;
        } else if (leave.leaveType === 'Emergency') {
          // Count Emergency leaves towards casual or sick as fallback, or separately. Let's add to casual/paid
          casualLeave += overlapDays;
        }
      }
    });
    unpaidLeave = Math.min(unpaidLeave, eligibleWorkingDays);

    // Fetch employee leave balances to pre-fill available balances in form
    const [balances] = await pool.query(
      'SELECT leave_type, remaining FROM leave_balances WHERE employee_id = ?',
      [employeeId]
    );

    let balanceCL = 0;
    let balanceSL = 0;
    let balanceEL = 0;
    let balanceCOff = 0;

    balances.forEach(b => {
      if (b.leave_type === 'Casual') balanceCL = Number(b.remaining);
      if (b.leave_type === 'Sick') balanceSL = Number(b.remaining);
      if (b.leave_type === 'Paid') balanceEL = Number(b.remaining);
    });

    const presentDays = Math.max(0, eligibleWorkingDays - unpaidLeave);

    return {
      workingDays,
      eligibleWorkingDays,
      sundays,
      totalDays,
      presentDays,
      casualLeave,
      earnedLeave,
      sickLeave,
      unpaidLeave,
      cOffTaken,
      balanceCL,
      balanceSL,
      balanceEL,
      balanceCOff
    };
  },

  async create(slipData) {
    const slipId = await this.getNextSlipId();
    const id = crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2) + Date.now().toString(36);

    const insertQuery = `
      INSERT INTO salary_slips (
        id, slipId, employee_id, salaryMonth, salaryYear, presentDays,
        casualLeave, earnedLeave, sickLeave, cOffTaken, unpaidLeave,
        balanceCL, balanceSL, balanceEL, balanceCOff,
        overtimeHours, overtime, bonus, incentive, pf, esi, loan,
        professionalTax, incomeTax, otherDeductions, adjAmount,
        workingDays, sundays, totalDays, cumulativePresentDays,
        basicPlusDA, adjustedHra, fixedAllowance, medicalAllowance, fba,
        miscEarnings, conveyance, grossEarnings, totalDeductions, netSalary, finalPay, leaveDeduction
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const values = [
      id,
      slipId,
      slipData.employee_id,
      parseInt(slipData.salaryMonth, 10),
      parseInt(slipData.salaryYear, 10),
      Number(slipData.presentDays) || 0.00,
      Number(slipData.casualLeave) || 0.00,
      Number(slipData.earnedLeave) || 0.00,
      Number(slipData.sickLeave) || 0.00,
      Number(slipData.cOffTaken) || 0.00,
      Number(slipData.unpaidLeave) || 0.00,
      Number(slipData.balanceCL) || 0.00,
      Number(slipData.balanceSL) || 0.00,
      Number(slipData.balanceEL) || 0.00,
      Number(slipData.balanceCOff) || 0.00,
      Number(slipData.overtimeHours) || 0.00,
      Number(slipData.overtime) || 0.00,
      Number(slipData.bonus) || 0.00,
      Number(slipData.incentive) || 0.00,
      Number(slipData.pf) || 0.00,
      Number(slipData.esi) || 0.00,
      Number(slipData.loan) || 0.00,
      Number(slipData.professionalTax) || 0.00,
      Number(slipData.incomeTax) || 0.00,
      Number(slipData.otherDeductions) || 0.00,
      Number(slipData.adjAmount) || 0.00,
      
      parseInt(slipData.workingDays, 10),
      parseInt(slipData.sundays, 10),
      parseInt(slipData.totalDays, 10),
      Number(slipData.cumulativePresentDays) || 0.00,
      
      Number(slipData.basicPlusDA) || 0.00,
      Number(slipData.adjustedHra) || 0.00,
      Number(slipData.fixedAllowance) || 0.00,
      Number(slipData.medicalAllowance) || 0.00,
      Number(slipData.fba) || 0.00,
      Number(slipData.miscEarnings) || 0.00,
      Number(slipData.conveyance) || 0.00,
      Number(slipData.grossEarnings) || 0.00,
      Number(slipData.totalDeductions) || 0.00,
      Number(slipData.netSalary) || 0.00,
      Number(slipData.finalPay) || 0.00,
      Number(slipData.leaveDeduction) || 0.00
    ];

    await pool.query(insertQuery, values);

    const [created] = await pool.query(`
      SELECT ss.*, emp.fullName as employeeName, emp.department, emp.employeeId, emp.designation, emp.grade
      FROM salary_slips ss
      JOIN employees emp ON ss.employee_id = emp.id
      WHERE ss.id = ?
    `, [id]);

    return {
      ...this.parseFields(created[0]),
      salaryMonthName: MONTHS[parseInt(slipData.salaryMonth, 10)],
    };
  },

  parseFields(ss) {
    return {
      ...ss,
      presentDays: Number(ss.presentDays),
      casualLeave: Number(ss.casualLeave),
      earnedLeave: Number(ss.earnedLeave),
      sickLeave: Number(ss.sickLeave),
      cOffTaken: Number(ss.cOffTaken),
      unpaidLeave: Number(ss.unpaidLeave),
      balanceCL: Number(ss.balanceCL),
      balanceSL: Number(ss.balanceSL),
      balanceEL: Number(ss.balanceEL),
      balanceCOff: Number(ss.balanceCOff),
      overtimeHours: Number(ss.overtimeHours),
      overtime: Number(ss.overtime),
      bonus: Number(ss.bonus),
      incentive: Number(ss.incentive),
      pf: Number(ss.pf),
      esi: Number(ss.esi),
      loan: Number(ss.loan),
      professionalTax: Number(ss.professionalTax),
      incomeTax: Number(ss.incomeTax),
      otherDeductions: Number(ss.otherDeductions),
      adjAmount: Number(ss.adjAmount),
      cumulativePresentDays: Number(ss.cumulativePresentDays),
      basicPlusDA: Number(ss.basicPlusDA),
      adjustedHra: Number(ss.adjustedHra),
      fixedAllowance: Number(ss.fixedAllowance),
      medicalAllowance: Number(ss.medicalAllowance),
      fba: Number(ss.fba),
      miscEarnings: Number(ss.miscEarnings),
      conveyance: Number(ss.conveyance),
      grossEarnings: Number(ss.grossEarnings),
      totalDeductions: Number(ss.totalDeductions),
      netSalary: Number(ss.netSalary),
      finalPay: Number(ss.finalPay),
      leaveDeduction: Number(ss.leaveDeduction),
      isPublished: Number(ss.isPublished) === 1,
      monthlyBonus: ss.monthlyBonus == null ? null : Number(ss.monthlyBonus),
      generatedAt: ss.generatedAt
    };
  }
};
