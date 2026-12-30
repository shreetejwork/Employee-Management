import { SalaryModel } from '../models/salary.js';
import { sendEmailWithAttachment } from '../config/email.js';
import { EmployeeModel } from '../models/employee.js';
import { calculateMonthlyPayroll } from '../utils/monthlyPayroll.js';

const parseSalaryPeriod = (month, year) => {
  const monthIndex = Number(month);
  const salaryYear = Number(year);
  if (
    !Number.isInteger(monthIndex) || monthIndex < 0 || monthIndex > 11 ||
    !Number.isInteger(salaryYear) || salaryYear < 1900
  ) {
    return null;
  }
  return { monthIndex, salaryYear };
};

const toDateKey = (value) => {
  if (value instanceof Date) {
    return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;
  }
  return String(value).slice(0, 10);
};

const getMonthEndDate = (monthIndex, year) => {
  const day = new Date(year, monthIndex + 1, 0).getDate();
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
};

const getTodayDateKey = () => {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
};

const isValidDateKey = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

const getSalaryTrendRange = (req, employee) => {
  const joiningDate = toDateKey(employee.joiningDate);
  const today = getTodayDateKey();
  const startDate = req.query.startDate || (joiningDate > today ? today : joiningDate);
  const endDate = req.query.endDate || today;
  if (
    !isValidDateKey(startDate) || !isValidDateKey(endDate) ||
    startDate < joiningDate || endDate > today || startDate > endDate
  ) {
    return null;
  }

  const [startYear, startMonth] = startDate.slice(0, 7).split('-').map(Number);
  const [endYear, endMonth] = endDate.slice(0, 7).split('-').map(Number);
  return {
    startDate,
    endDate,
    startYear,
    startMonth: startMonth - 1,
    endYear,
    endMonth: endMonth - 1,
  };
};

const getCompanySalaryTrendRange = (req) => {
  const { startDate, endDate } = req.query;
  if (
    typeof startDate !== 'string' || typeof endDate !== 'string' ||
    !isValidDateKey(startDate) || !isValidDateKey(endDate) ||
    startDate > endDate || endDate > getTodayDateKey()
  ) {
    return null;
  }

  const [startYear, startMonth] = startDate.slice(0, 7).split('-').map(Number);
  const [endYear, endMonth] = endDate.slice(0, 7).split('-').map(Number);
  if (startYear < 1900) return null;
  return {
    startDate,
    endDate,
    startYear,
    startMonth: startMonth - 1,
    endYear,
    endMonth: endMonth - 1,
  };
};

export const salaryController = {
  async getMonthlyPayroll(req, res) {
    const period = parseSalaryPeriod(req.query.month, req.query.year);
    const organization = req.query.organization;
    if (organization && !['WinRender Systems', 'Enviro Systems'].includes(organization)) {
      return res.status(400).json({ success: false, message: 'Choose a valid organization' });
    }
    if (!period) {
      return res.status(400).json({ success: false, message: 'Choose a valid salary month and year' });
    }

    try {
      const monthEnd = getMonthEndDate(period.monthIndex, period.salaryYear);
      const employees = (await EmployeeModel.getAll({ organization }))
        .filter((employee) =>
          employee.status === 'Active' && toDateKey(employee.joiningDate) <= monthEnd,
        );
      const slips = await SalaryModel.getByMonth(period.monthIndex, period.salaryYear);
      const slipsByEmployee = new Map(slips.map((slip) => [slip.employee_id, slip]));
      const payroll = await Promise.all(employees.map(async (employee) => {
        const attendance = await SalaryModel.prefillData({
          employeeId: employee.id,
          month: period.monthIndex,
          year: period.salaryYear,
          joiningDate: employee.joiningDate,
        });
        const slip = slipsByEmployee.get(employee.id) || null;
        const calculation = calculateMonthlyPayroll(
          employee,
          attendance,
          period.monthIndex,
          slip?.monthlyBonus,
        );
        return {
          id: employee.id,
          employee: {
            id: employee.id,
            employeeId: employee.employeeId,
            fullName: employee.fullName,
            department: employee.department,
            designation: employee.designation,
            grade: employee.grade,
            aadharNumber: employee.aadharNumber,
            panNumber: employee.panNumber,
            bankName: employee.bankName,
            accountNumber: employee.accountNumber,
            providentFundNumber: employee.providentFundNumber,
            uan: employee.uan,
            esiIp: employee.esiIp,
            joiningDate: employee.joiningDate,
            location: 'Pune',
            email: employee.email,
          },
          ...calculation,
          finalPay: slip ? Number(slip.finalPay) : calculation.finalPay,
          slip,
        };
      }));
      return res.status(200).json({ success: true, data: payroll });
    } catch (error) {
      console.error('Error calculating monthly payroll:', error);
      return res.status(500).json({ success: false, message: 'Failed to calculate monthly payroll' });
    }
  },

  async getEmployeeSlip(req, res) {
    const period = parseSalaryPeriod(req.query.month, req.query.year);
    if (!period) {
      return res.status(400).json({ success: false, message: 'Choose a valid salary month and year' });
    }
    if (!req.user.employee_id) {
      return res.status(403).json({ success: false, message: 'Employee account required' });
    }

    try {
      const slip = await SalaryModel.getByPeriod(
        req.user.employee_id,
        period.monthIndex,
        period.salaryYear,
        { publishedOnly: true },
      );
      return res.status(200).json({ success: true, data: slip });
    } catch (error) {
      console.error('Error fetching employee salary slip:', error);
      return res.status(500).json({ success: false, message: 'Failed to fetch salary slip' });
    }
  },

  async getEmployeeSalaryTrend(req, res) {
    try {
      const employee = await EmployeeModel.getById(req.params.employeeId);
      if (!employee) {
        return res.status(404).json({ success: false, message: 'Employee not found' });
      }
      const range = getSalaryTrendRange(req, employee);
      if (!range) {
        return res.status(400).json({ success: false, message: 'Choose a valid date range within the employee employment period' });
      }
      const data = await SalaryModel.getEmployeeCompanySpend({
        employeeDbId: employee.id,
        ...range,
        employee,
      });
      return res.status(200).json({ success: true, data, range: { startDate: range.startDate, endDate: range.endDate } });
    } catch (error) {
      console.error('Error fetching employee salary trend:', error);
      return res.status(500).json({ success: false, message: 'Failed to fetch employee salary trend' });
    }
  },

  async getCompanySalaryTrend(req, res) {
    const range = getCompanySalaryTrendRange(req);
    const { department, organization } = req.query;
    if (
      !range ||
      (department !== undefined &&
        (typeof department !== 'string' || department.length > 100)) ||
      (organization && !['WinRender Systems', 'Enviro Systems'].includes(organization))
    ) {
      return res.status(400).json({ success: false, message: 'Choose a valid date range and department' });
    }

    try {
      const data = await SalaryModel.getCompanySalaryTrend({
        ...range,
        department: department || null,
        organization: organization || null,
      });
      return res.status(200).json({
        success: true,
        data,
        range: {
          startDate: range.startDate,
          endDate: range.endDate,
          department: department || null,
          organization: organization || null,
        },
      });
    } catch (error) {
      console.error('Error fetching company salary trend:', error);
      return res.status(500).json({ success: false, message: 'Failed to fetch company salary trend' });
    }
  },

  async getMySalaryTrend(req, res) {
    if (!req.user.employee_id) {
      return res.status(403).json({ success: false, message: 'Employee account required' });
    }

    try {
      const employee = await EmployeeModel.getById(req.user.employee_id);
      if (!employee) {
        return res.status(404).json({ success: false, message: 'Employee not found' });
      }
      const range = getSalaryTrendRange(req, employee);
      if (!range) {
        return res.status(400).json({ success: false, message: 'Choose a valid date range within your employment period' });
      }
      const data = await SalaryModel.getSalaryTrend({
        employeeDbId: employee.id,
        ...range,
        publishedOnly: true,
      });
      return res.status(200).json({ success: true, data, range: { startDate: range.startDate, endDate: range.endDate } });
    } catch (error) {
      console.error('Error fetching employee salary trend:', error);
      return res.status(500).json({ success: false, message: 'Failed to fetch employee salary trend' });
    }
  },

  async generateMonthly(req, res) {
    const { employee_id: employeeId, organization } = req.body;
    const period = parseSalaryPeriod(req.body.salaryMonth, req.body.salaryYear);
    if (!employeeId || !period) {
      return res.status(400).json({ success: false, message: 'Employee, month, and year are required' });
    }

    try {
      const employee = await EmployeeModel.getById(employeeId);
      if (!employee || employee.status !== 'Active') {
        return res.status(404).json({ success: false, message: 'Active employee not found' });
      }
      if (organization && employee.organization !== organization) {
        return res.status(400).json({
          success: false,
          message: 'This employee belongs to a different organization',
        });
      }
      if (toDateKey(employee.joiningDate) > getMonthEndDate(period.monthIndex, period.salaryYear)) {
        return res.status(400).json({ success: false, message: 'Employee had not joined during the selected month' });
      }

      const existingSlip = await SalaryModel.getByPeriod(
        employeeId,
        period.monthIndex,
        period.salaryYear,
      );
      if (existingSlip) {
        return res.status(200).json({ success: true, data: existingSlip });
      }

      const attendance = await SalaryModel.prefillData({
        employeeId,
        month: period.monthIndex,
        year: period.salaryYear,
        joiningDate: employee.joiningDate,
      });
      const payroll = calculateMonthlyPayroll(employee, attendance, period.monthIndex);
      const previousSlips = await SalaryModel.getHistory({ employeeDbId: employeeId });
      const cumulativePresentDays = previousSlips
        .filter((slip) =>
          Number(slip.salaryYear) === period.salaryYear &&
          Number(slip.salaryMonth) < period.monthIndex,
        )
        .reduce((total, slip) => total + Number(slip.presentDays || 0), payroll.presentDays);

      const slip = await SalaryModel.create({
        employee_id: employeeId,
        salaryMonth: period.monthIndex,
        salaryYear: period.salaryYear,
        presentDays: payroll.presentDays,
        casualLeave: attendance.casualLeave,
        earnedLeave: attendance.earnedLeave,
        sickLeave: attendance.sickLeave,
        cOffTaken: attendance.cOffTaken,
        unpaidLeave: payroll.unpaidLeave,
        balanceCL: attendance.balanceCL,
        balanceSL: attendance.balanceSL,
        balanceEL: attendance.balanceEL,
        balanceCOff: attendance.balanceCOff,
        overtimeHours: 0,
        overtime: 0,
        bonus: 0,
        incentive: 0,
        pf: 0,
        esi: 0,
        loan: 0,
        professionalTax: payroll.professionalTax,
        incomeTax: 0,
        otherDeductions: 0,
        adjAmount: 0,
        workingDays: payroll.workingDays,
        sundays: attendance.sundays,
        totalDays: attendance.totalDays,
        cumulativePresentDays,
        basicPlusDA: payroll.basicPlusDA,
        adjustedHra: payroll.adjustedHra,
        fixedAllowance: payroll.fixedAllowance,
        medicalAllowance: payroll.medicalAllowance,
        fba: payroll.fba,
        miscEarnings: payroll.miscEarnings,
        conveyance: payroll.conveyance,
        grossEarnings: payroll.grossEarnings,
        totalDeductions: payroll.totalDeductions,
        netSalary: payroll.netSalary,
        finalPay: payroll.finalPay,
        leaveDeduction: payroll.leaveDeduction,
      });
      return res.status(201).json({ success: true, data: slip });
    } catch (error) {
      console.error('Error generating monthly salary slip:', error);
      if (error.code === 'ER_DUP_ENTRY') {
        try {
          const existingSlip = await SalaryModel.getByPeriod(
            employeeId,
            period.monthIndex,
            period.salaryYear,
          );
          if (existingSlip) return res.status(200).json({ success: true, data: existingSlip });
        } catch (lookupError) {
          console.error('Error checking existing salary slip:', lookupError);
          return res.status(500).json({ success: false, message: 'Failed to check generated salary slip' });
        }
      }
      return res.status(500).json({ success: false, message: 'Failed to generate monthly salary slip' });
    }
  },

  async publishMonthlySlip(req, res) {
    const { employee_id: employeeId } = req.body;
    const period = parseSalaryPeriod(req.body.salaryMonth, req.body.salaryYear);
    if (!employeeId || !period) {
      return res.status(400).json({ success: false, message: 'Employee, month, and year are required' });
    }

    try {
      const slip = await SalaryModel.publishByPeriod(
        employeeId,
        period.monthIndex,
        period.salaryYear,
      );
      if (!slip) {
        return res.status(404).json({ success: false, message: 'Salary slip not found for this employee and period' });
      }
      return res.status(200).json({ success: true, data: slip });
    } catch (error) {
      console.error('Error publishing monthly salary slip:', error);
      return res.status(500).json({ success: false, message: 'Failed to publish monthly salary slip' });
    }
  },

  async updateMonthlyBonus(req, res) {
    const { employee_id: employeeId } = req.body;
    const period = parseSalaryPeriod(req.body.salaryMonth, req.body.salaryYear);
    const bonus = Number(req.body.bonus);
    if (
      !employeeId || !period || req.body.bonus === undefined ||
      req.body.bonus === null || String(req.body.bonus).trim() === '' ||
      !Number.isFinite(bonus) || bonus < 0 || bonus > 9999999999.99
    ) {
      return res.status(400).json({ success: false, message: 'Employee, month, year, and a valid non-negative bonus are required' });
    }

    try {
      const slip = await SalaryModel.updateMonthlyBonus(
        employeeId,
        period.monthIndex,
        period.salaryYear,
        Math.round(bonus * 100) / 100,
      );
      if (!slip) {
        return res.status(404).json({ success: false, message: 'Generate the salary slip before adding a bonus' });
      }
      return res.status(200).json({ success: true, data: slip });
    } catch (error) {
      console.error('Error updating monthly salary bonus:', error);
      return res.status(500).json({ success: false, message: 'Failed to update monthly salary bonus' });
    }
  },

  async getHistory(req, res) {
    if (req.user.role === 'employee' && !req.user.employee_id) {
      return res.status(403).json({ success: false, message: 'Employee account required' });
    }

    try {
      const history = await SalaryModel.getHistory({
        employeeDbId: req.user.role === 'employee' ? req.user.employee_id : null,
        publishedOnly: req.user.role === 'employee',
      });
      return res.status(200).json({ success: true, data: history });
    } catch (error) {
      console.error('Error fetching salary history:', error);
      return res.status(500).json({ success: false, message: 'Failed to fetch salary history' });
    }
  },

  async prefill(req, res) {
    const { month, year } = req.query;
    const employeeId = req.user.role === 'employee' ? req.user.employee_id : req.query.employeeId;
    if (!employeeId || month === undefined || !year) {
      return res.status(400).json({ success: false, message: 'employeeId, month, and year are required' });
    }
    const monthIndex = Number(month);
    const salaryYear = Number(year);
    if (
      !Number.isInteger(monthIndex) || monthIndex < 0 || monthIndex > 11 ||
      !Number.isInteger(salaryYear) || salaryYear < 1900
    ) {
      return res.status(400).json({ success: false, message: 'Choose a valid salary month and year' });
    }

    try {
      const employee = await EmployeeModel.getById(employeeId);
      if (!employee) {
        return res.status(404).json({ success: false, message: 'Employee not found' });
      }
      const prefillData = await SalaryModel.prefillData({
        employeeId,
        month,
        year,
        joiningDate: employee.joiningDate,
      });
      return res.status(200).json({ success: true, data: prefillData });
    } catch (error) {
      console.error('Error pre-filling salary data:', error);
      return res.status(500).json({ success: false, message: 'Failed to prefill salary data' });
    }
  },

  async generate(req, res) {
    const slipData = req.body;
    if (
      (req.user.role === 'admin' && !slipData.employee_id) ||
      slipData.salaryMonth === undefined ||
      !slipData.salaryYear
    ) {
      return res.status(400).json({ success: false, message: 'Missing employee_id, month, or year' });
    }
    const monthIndex = Number(slipData.salaryMonth);
    const salaryYear = Number(slipData.salaryYear);
    if (
      !Number.isInteger(monthIndex) || monthIndex < 0 || monthIndex > 11 ||
      !Number.isInteger(salaryYear) || salaryYear < 1900
    ) {
      return res.status(400).json({ success: false, message: 'Choose a valid salary month and year' });
    }

    try {
      if (req.user.role === 'employee') {
        const existingSlip = await SalaryModel.getByPeriod(
          req.user.employee_id,
          monthIndex,
          salaryYear,
          { publishedOnly: true },
        );
        if (!existingSlip) {
          return res.status(404).json({
            success: false,
            message: 'Your administrator has not published a salary slip for this month',
          });
        }
        return res.status(200).json({ success: true, data: existingSlip });
      }

      const createdSlip = await SalaryModel.create(slipData);
      return res.status(201).json({ success: true, data: createdSlip });
    } catch (error) {
      console.error('Error generating salary slip:', error);
      // Handle unique constraint (employee cannot have multiple slips for same month/year)
      if (error.code === 'ER_DUP_ENTRY') {
        return res.status(400).json({
          success: false,
          message: 'A salary slip has already been generated for this employee in the selected period'
        });
      }
      return res.status(500).json({ success: false, message: 'Failed to generate salary slip' });
    }
  },

  async sendEmail(req, res) {
    const { employeeEmail, employeeName, monthName, year, pdfBase64, companyName } = req.body;
    
    if (!employeeEmail || !pdfBase64) {
      return res.status(400).json({ success: false, message: 'Employee email and PDF document are required' });
    }

    try {
      if (req.user.role === 'employee') {
        const employee = await EmployeeModel.getById(req.user.employee_id);
        if (!employee || employee.email !== employeeEmail) {
          return res.status(403).json({ success: false, message: 'Salary slips can only be emailed to your own address' });
        }
      }
      const cleanedBase64 = pdfBase64.replace(/^data:application\/pdf;base64,/, "");
      const buffer = Buffer.from(cleanedBase64, 'base64');
      
      const subject = `Salary Slip - ${monthName} ${year}`;
      const html = `
        <p>Dear ${employeeName},</p>
        <p>Please find attached your salary slip for ${monthName} ${year}.</p>
        <p>Kindly review the attached salary slip.</p>
        <p>If you have any questions, please contact the HR department.</p>
        <p>Regards,<br/>${companyName || 'HR Department'}</p>
      `;

      const safeName = (employeeName || 'Employee').replace(/\s+/g, '_');
      const result = await sendEmailWithAttachment({
        to: employeeEmail,
        subject,
        html,
        attachments: [
          {
            filename: `${safeName}_${monthName}_${year}_SalarySlip.pdf`,
            content: buffer,
            contentType: 'application/pdf'
          }
        ]
      });

      return res.status(200).json({
        success: true,
        message: result.simulated ? 'Email sent successfully (Simulated mode)' : 'Email sent successfully'
      });
    } catch (error) {
      console.error('Error sending salary slip email:', error);
      return res.status(500).json({ success: false, message: 'Failed to send email' });
    }
  }
};
