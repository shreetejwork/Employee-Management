import pool from "../config/db.js";
import { normalizePhones } from "../utils/normalizePhones.js";

export const CompanyModel = {
  async getInfo() {
    const [rows] = await pool.query(
      "SELECT * FROM company_information LIMIT 1",
    );

    return rows[0] || null;
  },

  async updateCompany(company) {
    const phones = normalizePhones(company.phones);

    const [rows] = await pool.query(
      "SELECT id FROM company_information LIMIT 1",
    );

    if (rows.length === 0) {
      await pool.query(
        `
        INSERT INTO company_information
        (
          name,
          shortName,
          tagline,
          website,
          email,
          phones,
          registeredOffice,
          manufacturingUnit
        )
        VALUES
        (?, ?, ?, ?, ?, ?, ?, ?)
        `,
        [
          company.name,
          company.shortName ?? null,
          company.tagline ?? null,
          company.website ?? null,
          company.email ?? null,
          phones,
          company.registeredOffice ?? null,
          company.manufacturingUnit ?? null,
        ],
      );
    } else {
      const id = rows[0].id;

      await pool.query(
        `
        UPDATE company_information
        SET
          name = ?,
          shortName = ?,
          tagline = ?,
          website = ?,
          email = ?,
          phones = ?,
          registeredOffice = ?,
          manufacturingUnit = ?,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
        `,
        [
          company.name,
          company.shortName ?? null,
          company.tagline ?? null,
          company.website ?? null,
          company.email ?? null,
          phones,
          company.registeredOffice ?? null,
          company.manufacturingUnit ?? null,
          id,
        ],
      );
    }

    return await this.getInfo();
  },
};
