import { EmployeeModel } from "../models/employee.js";
import { normalizePhones } from "../utils/normalizePhones.js";
import { getJoiningYear } from "../utils/employeeId.js";
import {
  getMonthlySalaryBreakdownFromAnnualCtc,
  getMonthlySalaryBreakdownFromLpa,
} from "../utils/salaryPackage.js";

const sanitizeEmployeeData = (employeeData) => ({
  ...employeeData,
  mobile: normalizePhones(employeeData.mobile),
  emergencyContactNumber: employeeData.emergencyContactNumber
    ? normalizePhones(employeeData.emergencyContactNumber)
    : employeeData.emergencyContactNumber,
});

const employeeManagedProfileFields = [
  'fatherName', 'motherName', 'gender', 'dateOfBirth', 'bloodGroup',
  'mobile', 'email', 'currentAddress', 'permanentAddress', 'city', 'state',
  'country', 'pinCode', 'panNumber', 'aadharNumber',
  'emergencyContactName', 'emergencyContactNumber', 'photo', 'remarks',
];
const ORGANIZATIONS = ['WinRender Systems', 'Enviro Systems'];

export const employeeController = {
  async getAll(req, res) {
    try {
      const { search, department, status, grade, organization } = req.query;
      const employees = await EmployeeModel.getAll({
        search,
        department,
        status,
        grade,
        organization,
      });
      return res.status(200).json({ success: true, data: employees });
    } catch (error) {
      console.error("Error fetching employees:", error);
      return res
        .status(500)
        .json({ success: false, message: "Failed to fetch employees" });
    }
  },

  async getById(req, res) {
    const { id } = req.params;
    try {
      const employee = await EmployeeModel.getById(id);
      if (!employee) {
        return res
          .status(404)
          .json({ success: false, message: "Employee not found" });
      }
      return res.status(200).json({ success: true, data: employee });
    } catch (error) {
      console.error("Error fetching employee:", error);
      return res
        .status(500)
        .json({ success: false, message: "Failed to fetch employee details" });
    }
  },

  async getNextId(req, res) {
    try {
      const { department, joiningDate } = req.query;
      if (!String(department || '').trim() || !String(joiningDate || '').trim()) {
        return res.status(400).json({
          success: false,
          message: 'Select a department and joining date to generate an employee ID',
        });
      }
      try {
        getJoiningYear(joiningDate);
      } catch {
        return res.status(400).json({
          success: false,
          message: 'Provide a valid joining date to generate an employee ID',
        });
      }
      const nextId = await EmployeeModel.getNextEmployeeId(department, joiningDate);
      return res.status(200).json({ success: true, data: nextId });
    } catch (error) {
      console.error("Error generating employee ID:", error);
      return res
        .status(500)
        .json({ success: false, message: "Failed to generate employee ID" });
    }
  },

  async create(req, res) {
    const employeeData = sanitizeEmployeeData(req.body);
    if (!ORGANIZATIONS.includes(employeeData.organization)) {
      return res.status(400).json({
        success: false,
        message: 'Select a valid organization',
      });
    }
    if (employeeData.annualCtc !== undefined) {
      const packageBreakdown = getMonthlySalaryBreakdownFromAnnualCtc(
        employeeData.annualCtc,
        {
          medicalInsurance: employeeData.medicalInsurance,
          employerPfDeduction: employeeData.employerPfDeduction,
          otherPerks: employeeData.otherPerks,
        },
      );
      if (!packageBreakdown) {
        return res.status(400).json({
          success: false,
          message: 'Annual CTC must exceed valid annual benefit amounts',
        });
      }
      delete packageBreakdown.remainingAnnualCtc;
      Object.assign(employeeData, packageBreakdown);
    } else if (employeeData.annualPackageLpa !== undefined) {
      const salaryBreakdown = getMonthlySalaryBreakdownFromLpa(employeeData.annualPackageLpa);
      if (!salaryBreakdown) {
        return res.status(400).json({
          success: false,
          message: 'Provide a valid positive annual package in LPA',
        });
      }
      Object.assign(employeeData, salaryBreakdown);
      delete employeeData.annualPackageLpa;
    }

    const requiredFields = [
      'fullName', 'mobile', 'department', 'designation', 'grade',
      'joiningDate', 'employmentType', 'status',
    ];
    const missingFields = requiredFields.filter(
      (field) => !String(employeeData[field] || '').trim(),
    );
    const salaryFields = [
      'basicPay', 'da', 'hra', 'fixedAllowance', 'medicalAllowance',
      'conveyance', 'fba', 'otherAllowances', 'medicalInsurance',
      'employerPfDeduction', 'otherPerks',
    ];
    const hasInvalidSalary = salaryFields.some(
      (field) => employeeData[field] !== undefined &&
        (!Number.isFinite(Number(employeeData[field])) || Number(employeeData[field]) < 0),
    );
    const employeePfPercentage = employeeData.employeePfPercentage;
    const hasInvalidEmployeePfPercentage = employeePfPercentage != null &&
      (!Number.isFinite(Number(employeePfPercentage)) ||
        Number(employeePfPercentage) < 0 ||
        Number(employeePfPercentage) > 100);
    const joiningDate = new Date(`${employeeData.joiningDate}T00:00:00Z`);
    const validJoiningDate =
      Number.isFinite(joiningDate.getTime()) &&
      joiningDate.toISOString().slice(0, 10) === employeeData.joiningDate;
    if (
      missingFields.length ||
      !/^[6-9]\d{9}$/.test(employeeData.mobile) ||
      !Number.isFinite(Number(employeeData.basicPay)) ||
      Number(employeeData.basicPay) <= 0 ||
      !validJoiningDate ||
      !['Active', 'Inactive'].includes(employeeData.status) ||
      hasInvalidSalary ||
      hasInvalidEmployeePfPercentage
    ) {
      return res.status(400).json({
        success: false,
        message: "Provide valid employee details, a 10-digit mobile number, and a positive basic salary",
      });
    }

    try {
      const id =
        employeeData.id ||
        (crypto.randomUUID
          ? crypto.randomUUID()
          : Math.random().toString(36).substring(2) + Date.now().toString(36));
      const newEmployee = await EmployeeModel.create({ ...employeeData, id });
      return res.status(201).json({ success: true, data: newEmployee });
    } catch (error) {
      console.error("Error creating employee:", error);
      return res
        .status(500)
        .json({ success: false, message: "Failed to register employee" });
    }
  },

  async update(req, res) {
    const { id } = req.params;

    try {
      const existingEmployee = await EmployeeModel.getById(id);
      if (!existingEmployee) {
        return res
          .status(404)
          .json({ success: false, message: "Employee not found" });
      }
      const employeeData = {
        ...existingEmployee,
        ...sanitizeEmployeeData(req.body),
        ...Object.fromEntries(
          employeeManagedProfileFields.map((field) => [field, existingEmployee[field]]),
        ),
      };
      if (!ORGANIZATIONS.includes(employeeData.organization)) {
        return res.status(400).json({
          success: false,
          message: 'Select a valid organization',
        });
      }
      const updated = await EmployeeModel.update(id, employeeData);
      if (!updated) {
        return res
          .status(404)
          .json({ success: false, message: "Employee not found" });
      }
      const updatedEmployee = await EmployeeModel.getById(id);
      return res.status(200).json({ success: true, data: updatedEmployee });
    } catch (error) {
      console.error("Error updating employee:", error);
      return res
        .status(500)
        .json({ success: false, message: "Failed to update employee" });
    }
  },

  async delete(req, res) {
    const { id } = req.params;
    try {
      const deleted = await EmployeeModel.delete(id);
      if (!deleted) {
        return res
          .status(404)
          .json({ success: false, message: "Employee not found" });
      }
      return res
        .status(200)
        .json({ success: true, message: "Employee deleted successfully" });
    } catch (error) {
      console.error("Error deleting employee:", error);
      return res
        .status(500)
        .json({ success: false, message: "Failed to delete employee" });
    }
  },
};
