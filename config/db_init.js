import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import pool from "./db.js";
import {
  formatEmployeeId,
  getEmployeeIdPrefix,
  getEmployeeIdSequence,
} from "../utils/employeeId.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const migrateEmployeeIds = async (connection) => {
  const [employees] = await connection.query(
    `SELECT id, employeeId, department, joiningDate
     FROM employees
     ORDER BY department, joiningDate, created_at, id`,
  );
  if (!employees.length) return;

  const [users] = await connection.query(
    "SELECT id, username, role, employee_id FROM users",
  );
  const employeeIds = new Set(employees.map(({ id }) => id));
  const accountsByEmployee = new Map();
  const employeeAccounts = new Set();
  const unlinkedAccountsByUsername = new Map();

  for (const user of users) {
    if (user.employee_id && employeeIds.has(user.employee_id)) {
      accountsByEmployee.set(user.employee_id, user);
      employeeAccounts.add(user.id);
    } else if (!user.employee_id && user.role === "employee") {
      unlinkedAccountsByUsername.set(user.username, user);
    }
  }

  for (const employee of employees) {
    if (accountsByEmployee.has(employee.id)) continue;
    const account = unlinkedAccountsByUsername.get(employee.employeeId);
    if (account) {
      accountsByEmployee.set(employee.id, account);
      employeeAccounts.add(account.id);
    }
  }

  const reservedUsernames = new Set(
    users
      .filter(({ id }) => !employeeAccounts.has(id))
      .map(({ username }) => username.toLowerCase()),
  );
  const employeeIdByEmployee = new Map();
  const changedEmployees = [];
  const usedEmployeeIds = new Set();
  const maxSequenceByPrefix = new Map();

  for (const employee of employees) {
    const sequence = getEmployeeIdSequence(
      employee.employeeId,
      employee.department,
      employee.joiningDate,
    );
    const idIsAvailable = !reservedUsernames.has(employee.employeeId.toLowerCase());
    if (sequence && idIsAvailable) {
      employeeIdByEmployee.set(employee.id, employee.employeeId);
      usedEmployeeIds.add(employee.employeeId.toLowerCase());
      const prefix = getEmployeeIdPrefix(employee.department, employee.joiningDate);
      maxSequenceByPrefix.set(prefix, Math.max(maxSequenceByPrefix.get(prefix) || 0, sequence));
    } else {
      changedEmployees.push(employee);
    }
  }

  for (const employee of changedEmployees) {
    const prefix = getEmployeeIdPrefix(employee.department, employee.joiningDate);
    let sequence = (maxSequenceByPrefix.get(prefix) || 0) + 1;
    let employeeId = formatEmployeeId(employee.department, employee.joiningDate, sequence);
    while (
      usedEmployeeIds.has(employeeId.toLowerCase()) ||
      reservedUsernames.has(employeeId.toLowerCase())
    ) {
      sequence += 1;
      employeeId = formatEmployeeId(employee.department, employee.joiningDate, sequence);
    }
    employeeIdByEmployee.set(employee.id, employeeId);
    usedEmployeeIds.add(employeeId.toLowerCase());
    maxSequenceByPrefix.set(prefix, sequence);
  }

  const accountUpdates = employees.flatMap((employee) => {
    const account = accountsByEmployee.get(employee.id);
    const employeeId = employeeIdByEmployee.get(employee.id);
    if (!account || (account.username === employeeId && account.employee_id === employee.id)) {
      return [];
    }
    return [{ account, employee, employeeId }];
  });

  for (const { account, employeeId } of accountUpdates) {
    if (account.username !== employeeId) {
      await connection.query(
        "UPDATE users SET username = ? WHERE id = ?",
        [`__employee_migration_${randomUUID()}`, account.id],
      );
    }
  }

  for (const employee of changedEmployees) {
    await connection.query(
      "UPDATE employees SET employeeId = ? WHERE id = ?",
      [`M${randomUUID().replaceAll("-", "").slice(0, 19)}`, employee.id],
    );
  }

  for (const employee of changedEmployees) {
    await connection.query(
      "UPDATE employees SET employeeId = ? WHERE id = ?",
      [employeeIdByEmployee.get(employee.id), employee.id],
    );
  }

  for (const { account, employee, employeeId } of accountUpdates) {
    await connection.query(
      "UPDATE users SET username = ?, employee_id = ? WHERE id = ?",
      [employeeId, employee.id, account.id],
    );
  }

  if (changedEmployees.length || accountUpdates.length) {
    console.log(
      `✅ Synchronized ${changedEmployees.length} department-based employee ID(s) and ${accountUpdates.length} employee login(s)`,
    );
  }
};

export const initializeDatabase = async () => {
  const connection = await pool.getConnection();

  try {
    console.log("🔄 Initializing database schema...");

    await connection.beginTransaction();

    // Read SQL file
    const sqlPath = path.join(__dirname, "..", "db_init.sql");
    const sqlContent = fs.readFileSync(sqlPath, "utf8");

    // Strip SQL line comments before splitting so comments cannot hide statements.
    const queries = sqlContent
      .replace(/^\s*--.*$/gm, "")
      .split(";")
      .map((q) => q.trim())
      .filter(Boolean);

    for (const query of queries) {
      await connection.query(query);
    }

    const [userColumns] = await connection.query(
      "SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users'",
    );
    const existingUserColumns = new Set(userColumns.map(({ COLUMN_NAME }) => COLUMN_NAME));
    if (!existingUserColumns.has("employee_id")) {
      await connection.query("ALTER TABLE users ADD COLUMN employee_id VARCHAR(36) NULL");
      await connection.query("ALTER TABLE users ADD UNIQUE KEY uq_user_employee (employee_id)");
    }
    if (!existingUserColumns.has("must_change_password")) {
      await connection.query(
        "ALTER TABLE users ADD COLUMN must_change_password TINYINT(1) NOT NULL DEFAULT 0",
      );
    }

    const [employeeColumns] = await connection.query(
      "SELECT COLUMN_NAME, IS_NULLABLE FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'employees'",
    );
    const existingEmployeeColumns = new Set(employeeColumns.map(({ COLUMN_NAME }) => COLUMN_NAME));
    if (!existingEmployeeColumns.has("profileComplete")) {
      await connection.query(
        "ALTER TABLE employees ADD COLUMN profileComplete TINYINT(1) NOT NULL DEFAULT 1",
      );
    }
    const employeeSalaryColumns = [
      ["annualCtc", "DECIMAL(12,2) NULL DEFAULT NULL"],
      ["medicalInsurance", "DECIMAL(12,2) NOT NULL DEFAULT 0.00"],
      ["employerPfDeduction", "DECIMAL(12,2) NOT NULL DEFAULT 0.00"],
      ["otherPerks", "DECIMAL(12,2) NOT NULL DEFAULT 0.00"],
      ["employeePfPercentage", "DECIMAL(5,2) NULL DEFAULT NULL"],
    ];
    for (const [column, definition] of employeeSalaryColumns) {
      if (!existingEmployeeColumns.has(column)) {
        await connection.query(
          `ALTER TABLE employees ADD COLUMN ${column} ${definition}`,
        );
      }
    }
    const employeeStatutoryColumns = [
      ["location", "VARCHAR(100) NULL"],
      ["providentFundNumber", "VARCHAR(50) NULL"],
      ["uan", "VARCHAR(50) NULL"],
      ["esiIp", "VARCHAR(50) NULL"],
    ];
    for (const [column, definition] of employeeStatutoryColumns) {
      if (!existingEmployeeColumns.has(column)) {
        await connection.query(
          `ALTER TABLE employees ADD COLUMN ${column} ${definition}`,
        );
      }
    }
    if (!existingEmployeeColumns.has("organization")) {
      await connection.query(
        "ALTER TABLE employees ADD COLUMN organization VARCHAR(50) NOT NULL DEFAULT 'WinRender Systems'",
      );
    }
    await connection.query(
      "UPDATE employees SET organization = 'WinRender Systems' WHERE organization IS NULL OR organization = ''",
    );
    if (
      employeeColumns.some(
        ({ COLUMN_NAME, IS_NULLABLE }) =>
          COLUMN_NAME === "dateOfBirth" && IS_NULLABLE === "NO",
      )
    ) {
      await connection.query("ALTER TABLE employees MODIFY dateOfBirth DATE NULL");
    }

    const [leaveColumns] = await connection.query(
      "SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'leave_requests'",
    );
    if (!leaveColumns.some(({ COLUMN_NAME }) => COLUMN_NAME === "rejectionReason")) {
      await connection.query(
        "ALTER TABLE leave_requests ADD COLUMN rejectionReason TEXT NULL",
      );
    }

    const [salaryColumns] = await connection.query(
      "SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'salary_slips'",
    );
    if (!salaryColumns.some(({ COLUMN_NAME }) => COLUMN_NAME === "isPublished")) {
      await connection.query(
        "ALTER TABLE salary_slips ADD COLUMN isPublished TINYINT(1) NOT NULL DEFAULT 0",
      );
    }
    if (!salaryColumns.some(({ COLUMN_NAME }) => COLUMN_NAME === "monthlyBonus")) {
      await connection.query(
        "ALTER TABLE salary_slips ADD COLUMN monthlyBonus DECIMAL(12,2) NULL DEFAULT NULL",
      );
    }

    const [holidayColumns] = await connection.query(
      "SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'holidays'",
    );
    if (!holidayColumns.some(({ COLUMN_NAME }) => COLUMN_NAME === "year")) {
      await connection.query("ALTER TABLE holidays ADD COLUMN year INT NULL");
    }
    await connection.query(
      "ALTER TABLE holidays MODIFY holidayDate DATE NULL",
    );
    await connection.query(
      "UPDATE holidays SET year = YEAR(holidayDate) WHERE year IS NULL AND holidayDate IS NOT NULL",
    );

    console.log("✅ Database schema verified");
    await connection.beginTransaction();
    await migrateEmployeeIds(connection);

    const [admins] = await connection.query(
      "SELECT id, password FROM users WHERE username = ?",
      ["admin"],
    );
    const hashedPassword = await bcrypt.hash("Admin", 10);

    if (admins.length === 0) {
      await connection.query(
        "INSERT INTO users (username, password, role, name) VALUES (?, ?, ?, ?)",
        ["admin", hashedPassword, "admin", "Administrator"],
      );
      console.log("✅ Default admin user created");
    } else if (await bcrypt.compare("admin123", admins[0].password)) {
      await connection.query("UPDATE users SET password = ? WHERE id = ?", [
        hashedPassword,
        admins[0].id,
      ]);
      console.log("✅ Default admin password updated");
    }

    const [unlinkedEmployees] = await connection.query(
      `SELECT e.id, e.employeeId, e.fullName, e.mobile
       FROM employees e
       LEFT JOIN users u ON u.employee_id = e.id
       WHERE u.id IS NULL AND e.employeeId <> '' AND e.mobile <> ''`,
    );
    let migratedAccounts = 0;
    for (const employee of unlinkedEmployees) {
      const initialPasswordHash = await bcrypt.hash(employee.mobile, 10);
      const [result] = await connection.query(
        `INSERT IGNORE INTO users
          (username, password, role, name, employee_id, must_change_password)
         VALUES (?, ?, 'employee', ?, ?, 1)`,
        [employee.employeeId, initialPasswordHash, employee.fullName, employee.id],
      );
      migratedAccounts += result.affectedRows;
    }
    if (migratedAccounts > 0) {
      console.log(`✅ Created ${migratedAccounts} employee login account(s) for existing employees`);
    }

    /* -------------------------
       SEED COMPANY INFO
    -------------------------- */
    const [company] = await connection.query(
      "SELECT COUNT(*) as count FROM company_information",
    );

    if (company[0].count === 0) {
      await connection.query(
        `INSERT INTO company_information 
        (name, shortName, tagline, website, email, phones, registeredOffice, manufacturingUnit)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          "WinRender Systems LLP.",
          "WinRender",
          "MFG. OF INTERNATIONAL QUALITY METAL DETECTORS FOR PHARMA / API / FOOD & FMCG INDUSTRIES",
          "www.winrendersystems.com",
          "sales@winrendersystems.com",
          "+91 98220 17652, +91 97630 30625",
          "Regd. Office: 6, SHILPTULA, S. No 157/28, D.P. ROAD, AUNDH, PUNE (MH) - 411 007 (INDIA)",
          "Mfg. Unit: 201, MAHINDRAKAR COMPLEX, ABOVE SBI, S. No. 42/1, WARJE-MALWADI, NDA ROAD, PUNE (MH) - 411 058 (INDIA)",
        ],
      );

      console.log("✅ Default company information created");
    }

    const defaultHolidays = [
      ['Republic Day', '2026-01-26'],
      ['Dhulivandan (Holi)', '2026-03-04'],
      ['Gudi Padwa', '2026-03-19'],
      ['Maharashtra Day', '2026-05-01'],
      ['Independence Day', '2026-08-15'],
      ['Ganesh Chaturthi', '2026-09-14'],
      ['Anant Chaturdashi', '2026-10-02'],
      ['Vijaya-Dashmi (Dushera)', '2026-10-20'],
      ['Diwali', '2026-11-08'],
      ['Diwali', '2026-11-09'],
      ['Diwali', '2026-11-10'],
      ['Diwali', '2026-11-11'],
    ];
    for (const [name, holidayDate] of defaultHolidays) {
      await connection.query(
        'INSERT IGNORE INTO holidays (id, name, holidayDate, year) VALUES (?, ?, ?, ?)',
        [randomUUID(), name, holidayDate, Number(holidayDate.slice(0, 4))],
      );
    }

    await connection.commit();
    console.log("🚀 Database initialization completed successfully");
  } catch (error) {
    await connection.rollback();

    console.error("❌ Database initialization failed:", error.message);
    throw error;
  } finally {
    connection.release();
  }
};
