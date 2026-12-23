import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import bcrypt from "bcryptjs";
import pool from "./db.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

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

    console.log("✅ Database schema verified");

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
